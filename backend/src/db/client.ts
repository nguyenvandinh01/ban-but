import { drizzle } from 'drizzle-orm/d1';
import type { Env } from '../env';
import * as schema from './schema';

/** Tạo Drizzle client từ binding D1 của request hiện tại. */
export function createDb(env: Env) {
  return drizzle(env.D1_DATABASE, { schema });
}

export type Database = ReturnType<typeof createDb>;
