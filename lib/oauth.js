import { cookies } from 'next/headers';
import { randomBytes } from 'crypto';
export async function newState(provider) {
  const s = randomBytes(16).toString('hex');
  (await cookies()).set(`oauth_${provider}`, s, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/' });
  return s;
}
export async function checkState(provider, s) {
  const store = await cookies(); const ok = s && store.get(`oauth_${provider}`)?.value === s;
  store.delete(`oauth_${provider}`); return ok;
}
