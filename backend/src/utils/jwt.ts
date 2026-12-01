/** JWT HS256 bằng Web Crypto API — không cần thư viện ngoài. */

export type JwtPayload = {
  sub: string;
  email: string;
  role: 'customer' | 'admin';
  iat: number;
  exp: number;
};

export const SESSION_COOKIE = 'session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 ngày

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded.padEnd(Math.ceil(padded.length / 4) * 4, '='));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function importKey(secret: string) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function signJwt(
  payload: Omit<JwtPayload, 'iat' | 'exp'>,
  secret: string,
): Promise<string> {
  if (!secret) throw new Error('JWT_SECRET chưa được cấu hình (.dev.vars / wrangler secret)');
  const now = Math.floor(Date.now() / 1000);
  const full: JwtPayload = { ...payload, iat: now, exp: now + SESSION_MAX_AGE };

  const header = base64UrlEncode(
    new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })),
  );
  const body = base64UrlEncode(
    new TextEncoder().encode(JSON.stringify(full)),
  );
  const data = new TextEncoder().encode(`${header}.${body}`);
  const signature = await crypto.subtle.sign('HMAC', await importKey(secret), data);

  return `${header}.${body}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export async function verifyJwt(
  token: string,
  secret: string,
): Promise<JwtPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlDecode(parts[2]!);
    const valid = await crypto.subtle.verify(
      'HMAC',
      await importKey(secret),
      signature,
      data,
    );
    if (!valid) return null;

    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlDecode(parts[1]!)),
    ) as JwtPayload;

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function parseCookie(cookieHeader: string | undefined, name: string) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

/**
 * Frontend (Pages) và API (Workers) là hai site khác nhau.
 * - HTTPS: cần SameSite=None; Secure để cookie được gửi kèm fetch cross-site.
 * - Local HTTP: SameSite=None bị browser từ chối → dùng Lax, bỏ Secure.
 */
export function serializeSessionCookie(token: string, origin: string | undefined) {
  const isHttps = Boolean(origin?.startsWith('https://'));
  const attributes = `HttpOnly${isHttps ? '; Secure' : ''}; SameSite=${isHttps ? 'None' : 'Lax'}; Path=/`;
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; ${attributes}; Max-Age=${SESSION_MAX_AGE}`;
}

export function clearedSessionCookie(origin: string | undefined) {
  const isHttps = Boolean(origin?.startsWith('https://'));
  const attributes = `HttpOnly${isHttps ? '; Secure' : ''}; SameSite=${isHttps ? 'None' : 'Lax'}; Path=/`;
  return `${SESSION_COOKIE}=; ${attributes}; Max-Age=0`;
}
