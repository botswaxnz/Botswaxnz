import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import sharp from 'sharp';
import ffmpeg from '@ffmpeg-installer/ffmpeg';

const run = promisify(execFile);
const DIR = () => path.resolve(process.env.DATA_PATH || './data', 'panel');
export const MAX_UPLOAD = 15 * 1024 * 1024;

export interface PanelMedia { type: 'image' | 'video'; buffer: Buffer; mime: string; updatedAt: number }

const kind = (b: Buffer): 'jpeg' | 'png' | 'webp' | 'gif' | 'mp4' | 'webm' | null => {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
  if (b.subarray(1, 4).toString() === 'PNG') return 'png';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (b.subarray(0, 3).toString() === 'GIF') return 'gif';
  if (b.subarray(4, 8).toString() === 'ftyp') return 'mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  return null;
};

async function toMp4(input: Buffer, ext: string): Promise<Buffer> {
  const id = crypto.randomBytes(6).toString('hex');
  const src = path.join(os.tmpdir(), `panel-${id}.${ext}`);
  const dst = path.join(os.tmpdir(), `panel-${id}.mp4`);
  fs.writeFileSync(src, input);
  try {
    await run(ffmpeg.path, [
      '-y', '-i', src, '-t', '15', '-an',
      '-vf', 'scale=trunc(min(iw\\,720)/2)*2:trunc(ow/a/2)*2:flags=lanczos',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', dst,
    ], { timeout: 60000 });
    return fs.readFileSync(dst);
  } catch {
    throw new Error('Gagal memproses file. Coba file lain.');
  } finally {
    fs.rmSync(src, { force: true });
    fs.rmSync(dst, { force: true });
  }
}

/** Validates and normalizes an upload: images become JPEG, GIF/video become a short silent MP4. */
export async function savePanelMedia(input: Buffer): Promise<{ type: 'image' | 'video' }> {
  if (input.length > MAX_UPLOAD) throw new Error('File terlalu besar (maks 15 MB)');
  const k = kind(input);
  if (!k) throw new Error('Format tidak didukung. Pakai JPG, PNG, WEBP, GIF, atau MP4.');

  let out: Buffer;
  let ext: 'jpg' | 'mp4';
  if (k === 'jpeg' || k === 'png' || k === 'webp') {
    out = await sharp(input).rotate().resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    ext = 'jpg';
  } else {
    out = await toMp4(input, k);
    ext = 'mp4';
  }
  fs.mkdirSync(DIR(), { recursive: true });
  for (const f of ['media.jpg', 'media.mp4']) fs.rmSync(path.join(DIR(), f), { force: true });
  fs.writeFileSync(path.join(DIR(), 'media.' + ext), out);
  return { type: ext === 'jpg' ? 'image' : 'video' };
}

export function getPanelMedia(): PanelMedia | null {
  for (const [file, type, mime] of [['media.jpg', 'image', 'image/jpeg'], ['media.mp4', 'video', 'video/mp4']] as const) {
    const p = path.join(DIR(), file);
    if (fs.existsSync(p)) return { type, mime, buffer: fs.readFileSync(p), updatedAt: fs.statSync(p).mtimeMs };
  }
  return null;
}

export function deletePanelMedia() {
  for (const f of ['media.jpg', 'media.mp4']) fs.rmSync(path.join(DIR(), f), { force: true });
}
