import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DIR = path.resolve(process.env.DATA_PATH || './data', 'lua');
const INDEX = path.join(DIR, 'index.json');
export const MAX_LUA_BYTES = 1024 * 1024;

export interface LuaMeta { id: string; name: string; owner: string; size: number; createdAt: string }

function readIndex(): LuaMeta[] {
  try { return JSON.parse(fs.readFileSync(INDEX, 'utf8')); } catch { return []; }
}
function writeIndex(list: LuaMeta[]) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(INDEX, JSON.stringify(list, null, 2));
}

export function saveLua(name: string, content: Buffer | string, owner: string): LuaMeta {
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
  if (buf.length > MAX_LUA_BYTES) throw new Error('File terlalu besar (maks 1 MB)');
  const id = crypto.randomBytes(8).toString('hex');
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, id + '.lua'), buf);
  const meta: LuaMeta = { id, name: name || id + '.lua', owner, size: buf.length, createdAt: new Date().toISOString() };
  writeIndex([...readIndex(), meta]);
  return meta;
}

export function readLua(id: string): string | null {
  if (!/^[a-f0-9]{16}$/.test(id)) return null;
  try { return fs.readFileSync(path.join(DIR, id + '.lua'), 'utf8'); } catch { return null; }
}

export const listLua = (owner?: string) => readIndex().filter(m => !owner || m.owner === owner);

export function deleteLua(id: string, owner?: string): boolean {
  const list = readIndex();
  const meta = list.find(m => m.id === id);
  if (!meta || (owner && meta.owner !== owner)) return false;
  try { fs.rmSync(path.join(DIR, id + '.lua')); } catch {}
  writeIndex(list.filter(m => m.id !== id));
  return true;
}

export function publicBase(): string {
  const explicit = process.env.PUBLIC_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const d = process.env.RAILWAY_PUBLIC_DOMAIN;
  return d ? `https://${d}` : `http://localhost:${process.env.PORT || 8080}`;
}
