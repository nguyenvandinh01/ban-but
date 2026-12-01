import type { Env } from '../env';
import {
  IMAGE_EXTENSIONS,
  makeImageKey,
  validateImage,
} from '../utils/image';

export type UploadResult =
  | { ok: true; key: string; url: string }
  | { ok: false; code: 'INVALID_FILE' | 'INVALID_TYPE' | 'TOO_LARGE'; message: string };

export async function uploadProductImage(env: Env, file: File): Promise<UploadResult> {
  if (!file || typeof file.arrayBuffer !== 'function') {
    return { ok: false, code: 'INVALID_FILE', message: 'Thiếu file ảnh' };
  }

  const check = await validateImage(file);
  if (!check.ok) {
    return {
      ok: false,
      code: file.size > 2 * 1024 * 1024 ? 'TOO_LARGE' : 'INVALID_TYPE',
      message: check.message,
    };
  }

  const extension = IMAGE_EXTENSIONS[file.type] ?? 'bin';
  const key = makeImageKey(extension);
  await env.R2_BUCKET.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
  });

  return {
    ok: true,
    key,
    url: `${env.IMAGE_BASE_URL.replace(/\/$/, '')}/${key}`,
  };
}
