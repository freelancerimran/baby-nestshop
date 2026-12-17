import { sslCallback } from '@/lib/ssl-callback';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = (req: Request) => sslCallback(req, 'cancel');
export const POST = (req: Request) => sslCallback(req, 'cancel');
