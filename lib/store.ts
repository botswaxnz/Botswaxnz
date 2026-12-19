import fs from 'fs';
import path from 'path';

export interface BotUser {
  phone: string;
  name: string;
  balance: number;
  limit: number;
  isPremium: boolean;
  isBanned: boolean;
  lastDaily: number;
  createdAt: string;
}

const DATA_FILE = path.resolve(process.env.DATA_PATH || './data', 'db.json');
let users: Record<string, BotUser> = {};
let saveTimer: NodeJS.Timeout | null = null;

try {
  if (fs.existsSync(DATA_FILE)) users = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')).users || {};
} catch {
  users = {};
}

function flush() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify({ users }, null, 2));
}

function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try { flush(); } catch {}
  }, 500);
}

export function normalizePhone(input: string): string {
  return String(input || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
}

export const DEFAULT_LIMIT = 100;

export const store = {
  get(phone: string, name?: string): BotUser {
    const id = normalizePhone(phone);
    if (!users[id]) {
      users[id] = {
        phone: id, name: name || id, balance: 1000, limit: DEFAULT_LIMIT,
        isPremium: false, isBanned: false, lastDaily: 0, createdAt: new Date().toISOString()
      };
      save();
    } else if (name && users[id].name !== name) {
      users[id].name = name;
      save();
    }
    return users[id];
  },
  update(phone: string, patch: Partial<BotUser>): BotUser {
    const u = store.get(phone);
    Object.assign(u, patch);
    save();
    return u;
  },
  all(): BotUser[] {
    return Object.values(users);
  },
  flush
};

export const rupiah = (n: number) => 'Rp ' + Math.floor(n).toLocaleString('id-ID');
