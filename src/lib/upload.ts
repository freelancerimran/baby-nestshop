import 'server-only';
import { promises as fs } from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';

export const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || './uploads');
const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/svg+xml': 'svg',
};
export const EXT_MIME: Record<string, string> = Object.fromEntries(Object.entries(MIME_EXT).map(([m, e]) => [e, m]));
export const MAX_BYTES = 5 * 1024 * 1024;

export async function saveUpload(file: File, folder: string) {
  const ext = MIME_EXT[file.type];
  if (!ext) throw new Error('Unsupported file type. Use JPG, PNG, WebP, GIF, AVIF or SVG.');
  if (file.size > MAX_BYTES) throw new Error('File is too large (max 5 MB).');
  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '').slice(0, 30) || 'misc';
  const name = `${Date.now().toString(36)}-${randomBytes(5).toString('hex')}.${ext}`;
  const buf = Buffer.from(await file.arrayBuffer());

  const sbUrl = process.env.SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'uploads';
  if (sbUrl && sbKey) {
    const cleanKey = sbKey.trim();
    console.log('SB_UPLOAD_DEBUG:', {
      url: sbUrl,
      prefix: cleanKey.slice(0, 8),
      len: cleanKey.length,
      dots: cleanKey.split('.').length - 1,
    });

    const objectPath = `${safeFolder}/${name}`;
    const res = await fetch(`${sbUrl.replace(/\/$/, '')}/storage/v1/object/${bucket}/${objectPath}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanKey}`,
        apikey: cleanKey,
        'Content-Type': file.type,
        'x-upsert': 'false',
      },
      body: buf,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(
        `Supabase Storage upload failed (${res.status}): ${detail || 'Check bucket settings, mime type, and file size.'}`
      );
    }
    return `${sbUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${objectPath}`;
  }

  const dir = path.join(UPLOAD_ROOT, safeFolder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), buf);
  return `/api/files/${safeFolder}/${name}`;
}
