import { promises as fs } from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { EXT_MIME, UPLOAD_ROOT } from '@/lib/upload';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: { path: string[] } }) {
  const rel = (params.path || []).join('/');
  const full = path.resolve(UPLOAD_ROOT, rel);
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) return new NextResponse('Not found', { status: 404 });
  const mime = EXT_MIME[path.extname(full).slice(1).toLowerCase()];
  if (!mime) return new NextResponse('Not found', { status: 404 });
  try {
    const buf = await fs.readFile(full);
    return new NextResponse(buf, {
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new NextResponse('Not found', { status: 404 });
  }
}
