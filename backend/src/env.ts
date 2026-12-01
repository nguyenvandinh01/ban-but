import type { D1Database, KVNamespace, R2Bucket } from '@cloudflare/workers-types';

/**
 * Bindings của Worker. Tên binding khớp với backend/wrangler.jsonc.
 * JWT_SECRET được cung cấp qua .dev.vars (local) hoặc `wrangler secret put` (remote).
 */
export interface Env {
  D1_DATABASE: D1Database;
  KV_CACHE: KVNamespace;
  R2_BUCKET: R2Bucket;
  JWT_SECRET: string;
  ALLOWED_ORIGIN: string;
  IMAGE_BASE_URL: string;
}
