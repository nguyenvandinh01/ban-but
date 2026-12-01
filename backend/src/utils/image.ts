import type { Env } from '../env';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE = 2 * 1024 * 1024; // 2MB

export function buildImageUrl(env: Env, key: string | null): string | null {
  if (!key) return null;
  return `${env.IMAGE_BASE_URL.replace(/\/$/, '')}/${key}`;
}

/** Kiểm tra cả MIME (do client khai báo) và magic byte của file. */
export async function validateImage(
  file: File,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!ALLOWED_TYPES.has(file.type)) {
    return { ok: false, message: 'Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP' };
  }
  if (file.size === 0 || file.size > MAX_SIZE) {
    return { ok: false, message: 'Ảnh phải lớn hơn 0 và không vượt quá 2MB' };
  }

  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const isWebp =
    header[0] === 0x52 && header[1] === 0x49 && header[2] === 0x46 && header[3] === 0x46 &&
    header[8] === 0x57 && header[9] === 0x45 && header[10] === 0x42 && header[11] === 0x50;

  const matches =
    (file.type === 'image/png' && isPng) ||
    (file.type === 'image/jpeg' && isJpeg) ||
    (file.type === 'image/webp' && isWebp);

  if (!matches) {
    return { ok: false, message: 'Nội dung file không khớp với định dạng ảnh đã khai báo' };
  }
  return { ok: true };
}

/** Sinh key an toàn, không dùng tên file gốc. */
export function makeImageKey(extension: string): string {
  const safeExt = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  return `products/${crypto.randomUUID()}.${safeExt}`;
}

export const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
