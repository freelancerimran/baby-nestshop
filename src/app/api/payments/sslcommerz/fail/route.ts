import { sslCallback } from '@/lib/ssl-callback';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = (req: Request) => sslCallback(req, 'fail');
export const POST = (req: Request) => sslCallback(req, 'fail');
