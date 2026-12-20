import { NextResponse } from 'next/server';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { saveUpload } from '@/lib/upload';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const u = await getUser();
  if (!u || !(can(u, 'products.manage') || can(u, 'content.manage') || can(u, 'landing.manage') || can(u, 'settings.manage')))
    return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'No file received' }, { status: 400 });
    const url = await saveUpload(file, String(form.get('folder') || 'misc'));
    return NextResponse.json({ url });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
