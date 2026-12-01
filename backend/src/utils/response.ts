import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Response thành công theo envelope: { success, data, message? }. */
export function success<T>(
  c: Context,
  data: T,
  message?: string,
  status: ContentfulStatusCode = 200,
) {
  return c.json(
    { success: true as const, data, ...(message ? { message } : {}) },
    status,
  );
}

/** Response lỗi theo envelope: { success:false, error:{ code, message, details? } }. */
export function fail(
  c: Context,
  code: string,
  message: string,
  status: ContentfulStatusCode = 400,
  details?: unknown,
) {
  return c.json(
    {
      success: false as const,
      error: { code, message, ...(details ? { details } : {}) },
    },
    status,
  );
}
