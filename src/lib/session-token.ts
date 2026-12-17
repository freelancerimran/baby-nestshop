// Edge-safe (used by middleware): only depends on `jose`.
import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'bn_session';
const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET is not set. Add a long random string to your environment variables.');
  return new TextEncoder().encode(s || 'dev-only-insecure-secret-change-me-please-32chars');
};

export async function signSession(payload: { uid: string }, days = 7) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(secret());
}

export async function verifySession(token?: string | null): Promise<{ uid: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return typeof payload.uid === 'string' ? { uid: payload.uid } : null;
  } catch {
    return null;
  }
}
