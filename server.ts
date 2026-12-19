import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import fs from 'fs';
// Database client wrapper
import pino from 'pino';
import {
  default as makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  Browsers,
  delay,
  getContentType,
  getInteractiveResponse,
  normalizeMessageContent
} from '@whiskeysockets/baileys';
import { store, normalizePhone } from './lib/store.ts';
import { readLua } from './lib/lua.ts';
import { savePanelMedia, getPanelMedia, deletePanelMedia, MAX_UPLOAD } from './lib/panel.ts';
import { Boom } from '@hapi/boom';
import qrcode from 'qrcode';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'ryeenzyxnz_secret_key';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const SESSION_PATH = process.env.SESSION_PATH || './session';

const logger = pino({ level: 'info' });

// Global Bot State
let sock: any = null;
let qrCodeDataUrl: string | null = null;
let connectionStatus: 'disconnected' | 'connecting' | 'open' = 'disconnected';
let lastPairingCode: string | null = null;
let connectedPhone: string | null = null;
const logsBuffer: { id: string; level: string; message: string; timestamp: string }[] = [];

function addLog(level: string, message: string) {
  const logItem = {
    id: Math.random().toString(36).substring(7),
    level,
    message,
    timestamp: new Date().toISOString()
  };
  logsBuffer.unshift(logItem);
  if (logsBuffer.length > 100) logsBuffer.pop();
  io.emit('log', logItem);
  console.log(`[${level}] ${message}`);
}

// Load Plugins dynamically
const plugins: any[] = [];
async function loadPlugins() {
  const pluginsDir = path.resolve(__dirname, 'plugins');
  if (!fs.existsSync(pluginsDir)) {
    fs.mkdirSync(pluginsDir, { recursive: true });
  }
  const files = fs.readdirSync(pluginsDir).filter(f => f.endsWith('.ts') || f.endsWith('.js'));
  for (const file of files) {
    try {
      const pluginPath = path.join(pluginsDir, file);
      // Use dynamic import with file URL for ESM
      const pluginModule = await import(`file://${pluginPath}`);
      if (pluginModule.default) {
        plugins.push(pluginModule.default);
        addLog('INFO', `Loaded plugin: ${pluginModule.default.name}`);
      }
    } catch (err: any) {
      addLog('ERROR', `Failed to load plugin ${file}: ${err.message}`);
    }
  }
}

// Initialize WhatsApp Bot
async function startWhatsApp() {
  addLog('INFO', 'Starting WhatsApp Bot session...');
  connectionStatus = 'connecting';
  io.emit('status', { status: connectionStatus, phone: connectedPhone });

  const { state, saveCreds } = await useMultiFileAuthState(SESSION_PATH);

  sock = makeWASocket({
    auth: state,
    printQRInTerminal: true,
    browser: Browsers.ubuntu('Chrome'),
    logger: pino({ level: 'silent' })
  });

  sock.ev.on('connection.update', async (update: any) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      qrCodeDataUrl = await qrcode.toDataURL(qr);
      addLog('INFO', 'New QR Code generated for scanning.');
      io.emit('qr', qrCodeDataUrl);
    }

    if (connection === 'close') {
      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      connectionStatus = 'disconnected';
      connectedPhone = null;
      qrCodeDataUrl = null;
      io.emit('status', { status: connectionStatus, phone: connectedPhone });
      addLog('WARN', `Connection closed due to ${lastDisconnect?.error?.message}, reconnecting: ${shouldReconnect}`);

      if (shouldReconnect) {
        setTimeout(startWhatsApp, 3000);
      } else {
        addLog('ERROR', 'Session logged out. Please clear session and re-pair.');
      }
    } else if (connection === 'open') {
      connectionStatus = 'open';
      qrCodeDataUrl = null;
      connectedPhone = sock.user?.id ? sock.user.id.split(':')[0] : 'Connected';
      addLog('INFO', `WhatsApp connected successfully as ${connectedPhone}!`);
      io.emit('status', { status: connectionStatus, phone: connectedPhone });
    }
  });

  sock.ev.on('creds.update', saveCreds);

  // Message Handler
  sock.ev.on('messages.upsert', async ({ messages, type }: any) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      if (!m.message || m.key.fromMe) continue;

      const remoteJid = m.key.remoteJid;
      const content: any = normalizeMessageContent(m.message) || m.message;
      const messageType = getContentType(content);
      // A tapped button / list row arrives as a reply whose id is the command to run
      const tapped = getInteractiveResponse(m.message)?.id;
      const body: string = tapped ||
        content.conversation ||
        content.extendedTextMessage?.text ||
        content.imageMessage?.caption ||
        content.videoMessage?.caption ||
        content.documentMessage?.caption ||
        '';

      if (!body) continue;
      if (tapped && m.key.fromMe) continue;

      const prefix = process.env.PREFIX || '.';
      if (!body.startsWith(prefix)) continue;

      const parts = body.slice(prefix.length).trim().split(/\s+/);
      const command = parts.shift()?.toLowerCase();
      if (!command) continue;
      const args = parts;
      // raw text after the command, newlines preserved (for code snippets)
      const text = body.slice(prefix.length).trim().slice(command.length).trim();
      const pushName = m.pushName || 'User';
      const isGroup = !!remoteJid?.endsWith('@g.us');
      const k: any = m.key;
      const senderJid: string = isGroup
        ? (k.participantAlt?.endsWith('@s.whatsapp.net') ? k.participantAlt : k.participant) || ''
        : (k.remoteJidAlt?.endsWith('@s.whatsapp.net') ? k.remoteJidAlt : remoteJid) || '';
      const senderNumber = normalizePhone(senderJid);
      const ownerNumber = normalizePhone(process.env.OWNER_NUMBER || '6281234567890');
      const isOwner = senderNumber === ownerNumber;

      const user = store.get(senderNumber, pushName);
      if (user.isBanned && !isOwner) continue;

      addLog('INFO', `Cmd [${command}] from ${pushName} (${senderNumber}) in ${isGroup ? 'Group' : 'Private'}`);

      // Find matching plugin
      const plugin = plugins.find(p => p.command.includes(command));
      void messageType;
      if (plugin) {
        try {
          await plugin.execute({
            sock,
            m,
            args,
            text,
            command,
            pushName,
            prefix,
            isOwner,
            isGroup,
            senderNumber,
            senderJid,
            user,
            content,
            config: process.env,
            plugins,
            db: store
          });
        } catch (err: any) {
          addLog('ERROR', `Plugin execution error (${command}): ${err.message}`);
          await sock.sendMessage(remoteJid, { text: `Terjadi kesalahan saat menjalankan perintah: ${err.message}` }, { quoted: m });
        }
      }
    }
  });
}

// Middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());
app.use(cookieParser());

// Auth Middleware
const verifyJwt = (req: any, res: any, next: any) => {
  const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    (req as any).user = decoded;
    next();
  } catch {
    return res.status(403).json({ error: 'Invalid token' });
  }
};

// API Routes
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), botStatus: connectionStatus });
});

app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
    res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', maxAge: 7 * 24 * 60 * 60 * 1000 });
    return res.json({ success: true, token });
  }
  res.status(401).json({ error: 'Password salah!' });
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ success: true });
});

app.get('/api/me', verifyJwt, (req, res) => {
  res.json({ authenticated: true, user: (req as any).user });
});

app.get('/api/bot/status', verifyJwt, (req, res) => {
  res.json({
    status: connectionStatus,
    phone: connectedPhone,
    qr: qrCodeDataUrl,
    uptime: process.uptime()
  });
});

app.post('/api/bot/restart', verifyJwt, async (req, res) => {
  addLog('INFO', 'Restarting bot via API dashboard...');
  if (sock) {
    try {
      await sock.end(undefined);
    } catch {}
  }
  // The 'close' handler reconnects on its own; starting a second socket here would duplicate it.
  if (!sock) setTimeout(startWhatsApp, 1000);
  res.json({ success: true, message: 'Bot sedang direstart...' });
});

app.post('/api/bot/logout', verifyJwt, async (req, res) => {
  addLog('INFO', 'Logging out WhatsApp session via API...');
  if (sock) {
    try {
      await sock.logout();
    } catch {}
  }
  if (fs.existsSync(SESSION_PATH)) {
    fs.rmSync(SESSION_PATH, { recursive: true, force: true });
  }
  connectionStatus = 'disconnected';
  connectedPhone = null;
  qrCodeDataUrl = null;
  io.emit('status', { status: connectionStatus, phone: connectedPhone });
  setTimeout(startWhatsApp, 2000);
  res.json({ success: true, message: 'Sesi dibersihkan & bot restart...' });
});

app.post('/api/bot/pair', verifyJwt, async (req, res) => {
  const { phoneNumber } = req.body;
  if (!phoneNumber) return res.status(400).json({ error: 'Nomor WhatsApp diperlukan' });

  try {
    if (!sock) {
      await startWhatsApp();
      await delay(3000);
    }
    if (sock && !sock.authState.creds.registered) {
      const digits = String(phoneNumber).replace(/[^0-9]/g, '');
      if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) {
        return res.status(400).json({ error: 'Nomor tidak valid. Pakai kode negara tanpa +, 0, atau spasi (contoh: 628123456789).' });
      }
      // Pairing codes can only be requested once the socket has connected to WhatsApp
      await delay(2000);
      let code: string;
      try {
        code = await sock.requestPairingCode(digits);
      } catch {
        await delay(3000);
        code = await sock.requestPairingCode(digits);
      }
      lastPairingCode = code;
      addLog('INFO', `Pairing code generated for ${phoneNumber}: ${code}`);
      return res.json({ success: true, code });
    } else {
      return res.status(400).json({ error: 'Bot sudah terhubung atau belum siap requesting pairing code.' });
    }
  } catch (err: any) {
    addLog('ERROR', `Pairing error: ${err.message}`);
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/logs', verifyJwt, (req, res) => {
  res.json(logsBuffer);
});

app.get('/api/settings', verifyJwt, async (req, res) => {
  res.json({
    botName: process.env.BOT_NAME || 'RYEENZYXNZ',
    prefix: process.env.PREFIX || '.',
    ownerNumber: process.env.OWNER_NUMBER || '6281234567890'
  });
});

app.post('/api/settings', verifyJwt, async (req, res) => {
  const { botName, prefix, ownerNumber } = req.body;
  if (botName) process.env.BOT_NAME = botName;
  if (prefix) process.env.PREFIX = prefix;
  if (ownerNumber) process.env.OWNER_NUMBER = ownerNumber;
  addLog('INFO', 'Bot settings updated successfully.');
  res.json({ success: true });
});

// Public raw script endpoint, used by loadstring(game:HttpGet(url))()
app.get('/raw/:id', (req, res) => {
  const id = String(req.params.id).replace(/\.lua$/, '');
  const file = readLua(id);
  if (file === null) return res.status(404).type('text/plain').send('-- not found');
  res.type('text/plain; charset=utf-8').set('Cache-Control', 'no-store').send(file);
});

// Panel thumbnail (image / GIF / video) shown on the .start panel
app.get('/api/panel/media', verifyJwt, (req, res) => {
  const media = getPanelMedia();
  if (!media) return res.status(404).json({ error: 'Belum ada media' });
  res.type(media.mime).set('Cache-Control', 'no-store').send(media.buffer);
});

app.post('/api/panel/media', verifyJwt, express.raw({ type: () => true, limit: MAX_UPLOAD }), async (req, res) => {
  try {
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'File kosong' });
    const result = await savePanelMedia(req.body);
    addLog('INFO', `Panel media updated (${result.type})`);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/panel/media', verifyJwt, (req, res) => {
  deletePanelMedia();
  res.json({ success: true });
});

app.get('/api/users', verifyJwt, (req, res) => {
  res.json(store.all());
});

app.post('/api/users/:phone', verifyJwt, (req, res) => {
  const phone = normalizePhone(req.params.phone);
  if (phone.length < 8) return res.status(400).json({ error: 'Nomor tidak valid' });
  const { isPremium, isBanned } = req.body || {};
  const patch: any = {};
  if (typeof isPremium === 'boolean') patch.isPremium = isPremium;
  if (typeof isBanned === 'boolean') patch.isBanned = isBanned;
  res.json(store.update(phone, patch));
});

// Serve Frontend in Production / Dev
const distPath = path.resolve(__dirname, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Socket.IO: only authenticated admins (the stream carries the pairing QR and logs)
io.use((socket, next) => {
  try {
    const cookieHeader = socket.handshake.headers.cookie || '';
    const token = cookieHeader.split(';').map(c => c.trim()).find(c => c.startsWith('token='))?.slice(6);
    if (!token) return next(new Error('Unauthorized'));
    jwt.verify(decodeURIComponent(token), JWT_SECRET);
    next();
  } catch {
    next(new Error('Unauthorized'));
  }
});

// Socket.IO connection
io.on('connection', (socket) => {
  socket.emit('status', { status: connectionStatus, phone: connectedPhone });
  if (qrCodeDataUrl) socket.emit('qr', qrCodeDataUrl);
});

// Start Server
server.listen(Number(PORT), '0.0.0.0', async () => {
  console.log(`RYEENZYXNZ Server running on port ${PORT}`);
  addLog('INFO', `Server initialized on port ${PORT}`);
  await loadPlugins();
  await startWhatsApp();
});

process.on('SIGTERM', async () => {
  addLog('WARN', 'SIGTERM received. Shutting down gracefully...');
  if (sock) await sock.end(undefined);
  store.flush();
  process.exit(0);
});
