import type { Context } from 'hono';
import type { AppEnv } from '../types';
import {
  clearedSessionCookie,
  serializeSessionCookie,
} from './jwt';

export function setSessionCookie(c: Context<AppEnv>, token: string) {
  c.header(
    'Set-Cookie',
    serializeSessionCookie(token, c.env.ALLOWED_ORIGIN.split(',')[0]),
  );
}

export function clearSessionCookie(c: Context<AppEnv>) {
  c.header(
    'Set-Cookie',
    clearedSessionCookie(c.env.ALLOWED_ORIGIN.split(',')[0]),
  );
}
