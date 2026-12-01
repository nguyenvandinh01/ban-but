import type { ApiResponse } from '@penstore/shared';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8787/api/v1';

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/** Đăng ký một lần trong App để xóa session khi API trả 401 (token hết hạn/bị khóa). */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

type RequestOptions = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...options.headers,
      },
    });
  } catch {
    throw new ApiClientError(
      'NETWORK_ERROR',
      'Không thể kết nối đến API. Hãy kiểm tra máy chủ backend.',
      0,
    );
  }

  const text = await response.text().catch(() => '');
  let payload: ApiResponse<T> | null = null;

  if (text) {
    try {
      payload = JSON.parse(text) as ApiResponse<T>;
    } catch {
      throw new ApiClientError(
        'INVALID_RESPONSE',
        'API trả về dữ liệu không hợp lệ',
        response.status,
      );
    }
  }

  if (!payload || !payload.success) {
    const code = payload && !payload.success ? payload.error.code : 'INVALID_RESPONSE';
    const message =
      payload && !payload.success
        ? payload.error.message
        : `Không thể kết nối API (${response.status})`;

    if (response.status === 401) unauthorizedHandler?.();
    throw new ApiClientError(code, message, response.status);
  }

  return payload.data;
}

const jsonHeaders = { 'Content-Type': 'application/json' };

export const apiGet = <T>(path: string, signal?: AbortSignal) =>
  request<T>(path, { method: 'GET', signal });

export const apiPost = <T>(path: string, body?: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: jsonHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const apiPostWithHeaders = <T>(
  path: string,
  body: unknown,
  headers: Record<string, string>,
) =>
  request<T>(path, {
    method: 'POST',
    headers: { ...jsonHeaders, ...headers },
    body: JSON.stringify(body),
  });

export const apiPut = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'PUT', headers: jsonHeaders, body: JSON.stringify(body) });

export const apiPatch = <T>(path: string, body?: unknown) =>
  request<T>(path, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const apiDelete = <T>(path: string) => request<T>(path, { method: 'DELETE' });

/** Upload dùng FormData — KHÔNG đặt Content-Type, trình duyệt tự thêm boundary. */
export const apiUpload = <T>(path: string, formData: FormData) =>
  request<T>(path, { method: 'POST', body: formData });
