/**
 * QA/Security checks bổ sung cho PenStore API.
 *   node scripts/qa-api.mjs
 * Yêu cầu API :8787 đang chạy. Không hardcode secret — đọc backend/.dev.vars.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vars = {};
for (const line of readFileSync(resolve(root, 'backend/.dev.vars'), 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  const index = trimmed.indexOf('=');
  if (index > 0 && !trimmed.startsWith('#')) {
    vars[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
  }
}

const BASE = 'http://localhost:8787/api/v1';
let passed = 0;
let failed = 0;
const defects = [];

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    defects.push(`${name}${detail ? ` — ${detail}` : ''}`);
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function req(method, path, options = {}) {
  const headers = { ...(options.headers ?? {}) };
  if (options.token) headers.Cookie = `session=${options.token}`;
  if (options.body !== undefined && !options.raw) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: options.raw
      ? options.body
      : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* giữ null */
  }
  const match = (response.headers.get('set-cookie') ?? '').match(/session=([^;]+)/);
  return {
    status: response.status,
    json,
    text,
    headers: response.headers,
    token: match ? decodeURIComponent(match[1]) : options.token,
  };
}

const stamp = Date.now().toString(36);
const ip = (n) => ({ 'X-Forwarded-For': `10.9.8.${n}` });

async function main() {
  console.log('\nPenStore QA/Security API checks\n');

  /* --- Error handling & validation --- */
  let r = await req('GET', '/khong-co-endpoint-nay');
  check('unknown endpoint → 404 NOT_FOUND', r.status === 404 && r.json?.error?.code === 'NOT_FOUND');

  r = await req('POST', '/auth/login', { body: '{bad json', raw: true });
  check('JSON malformed → 400, không 500', r.status === 400, `status=${r.status}`);

  r = await req('GET', '/products?page=-1');
  check('query âm bị Zod chặn', r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR');

  /* --- SQL injection (Drizzle parameterizes) --- */
  r = await req('GET', `/products?q=${encodeURIComponent("' OR 1=1 --")}`);
  check('SQLi trong q/search không gây 5xx', r.status === 200 && r.json?.success === true, `status=${r.status}`);

  r = await req('GET', `/products/${encodeURIComponent("but-gel' OR 1=1 --")}`);
  check('SQLi trong slug → 404 thay vì 500', r.status === 404 && r.json?.error?.code === 'NOT_FOUND', `status=${r.status}`);

  r = await req('POST', '/auth/login', {
    body: { email: "' OR 1=1 --", password: 'x' },
    headers: ip(1),
  });
  check('SQLi trong email → 400/401, không 500', [400, 401].includes(r.status), `status=${r.status}`);

  /* --- Auth session & RBAC --- */
  r = await req('POST', '/orders', {
    body: { recipientName: 'A', recipientPhone: '0912345678', shippingAddress: 'Dia chi test' },
    headers: { 'Idempotency-Key': `guest-${stamp}` },
  });
  check('guest đặt hàng → 401', r.status === 401 && r.json?.error?.code === 'UNAUTHORIZED');

  r = await req('GET', '/cart');
  check('guest xem giỏ → 401', r.status === 401);

  r = await req('POST', '/auth/login', {
    body: { email: vars.CUSTOMER_EMAIL, password: vars.CUSTOMER_PASSWORD },
    headers: ip(20),
  });
  const customerToken = r.token;
  check('đăng nhập customer seed', r.status === 200 && Boolean(customerToken), `${r.status} ${r.text.slice(0, 160)} email=${vars.CUSTOMER_EMAIL}`);
  await req('DELETE', '/cart', { token: customerToken }); // cô lập dữ liệu test
  const cookieHeader = r.headers.get('set-cookie') ?? '';
  check(
    'cookie session: HttpOnly + SameSite=Lax + Path=/',
    /HttpOnly/i.test(cookieHeader) && /SameSite=Lax/i.test(cookieHeader) && /Path=\//i.test(cookieHeader),
    cookieHeader.slice(0, 120),
  );
  check('không trả password_hash/JWT_SECRET trong response', !/password_hash|pbkdf2\$|JWT_SECRET/i.test(r.text));

  r = await req('GET', '/admin/orders', { token: customerToken });
  check('customer gọi admin API → 403', r.status === 403 && r.json?.error?.code === 'FORBIDDEN');

  r = await req('POST', '/admin/uploads', { token: customerToken, body: 'x', raw: true });
  check('customer upload ảnh → 403', r.status === 403);

  r = await req('POST', '/auth/login', {
    body: { email: vars.ADMIN_EMAIL, password: vars.ADMIN_PASSWORD },
    headers: ip(21),
  });
  const adminToken = r.token;
  check('đăng nhập admin seed', r.status === 200 && r.json?.data?.role === 'admin');

  const adminUsers = await req('GET', '/admin/users?page=1&limit=20', { token: adminToken });
  check('danh sách user không lộ password_hash', !/password_hash|pbkdf2\$/i.test(adminUsers.text));

  /* --- Validation dữ liệu nhạy --- */
  const catSlug = `qa-cat-${stamp}`;
  r = await req('POST', '/admin/categories', {
    token: adminToken,
    body: { name: 'QA cat', slug: "'; DROP TABLE products; --" },
  });
  check('slug chứa SQL injection bị Zod chặn', r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR');

  const createdCat = await req('POST', '/admin/categories', {
    token: adminToken,
    body: { name: `QA ${stamp}`, slug: catSlug },
  });
  const categoryId = createdCat.json?.data?.id;
  check('tạo danh mục QA để test', createdCat.status === 201 && Boolean(categoryId));

  r = await req('POST', '/admin/products', {
    token: adminToken,
    body: { categoryId, name: 'Gia am', slug: `qa-gia-am-${stamp}`, price: -1, stockQuantity: 1 },
  });
  check('giá âm bị chặn', r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR');

  r = await req('POST', '/admin/products', {
    token: adminToken,
    body: { categoryId, name: 'Ton am', slug: `qa-ton-am-${stamp}`, price: 1000, stockQuantity: -1 },
  });
  check('tồn âm bị chặn', r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR');

  /* --- Upload bảo mật --- */
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );

  r = await req('POST', '/admin/uploads', { token: adminToken, body: 'hello', raw: true, headers: { 'Content-Type': 'text/plain' } });
  check('upload không phải multipart → 400', r.status === 400);

  const fakeForm = new FormData();
  fakeForm.append('file', new File([Buffer.from('<script>alert(1)</script>')], 'x.png', { type: 'image/png' }));
  r = await req('POST', '/admin/uploads', { token: adminToken, body: fakeForm, raw: true });
  check('giả MIME PNG (nội dung HTML) bị chặn magic-byte', r.status === 400 && /khớp|MIME|ảnh/i.test(r.json?.error?.message ?? ''), JSON.stringify(r.json?.error));

  const bigForm = new FormData();
  bigForm.append('file', new File([Buffer.alloc(3 * 1024 * 1024, 1)], 'big.png', { type: 'image/png' }));
  r = await req('POST', '/admin/uploads', { token: adminToken, body: bigForm, raw: true });
  check('upload > 2MB bị chặn', r.status === 400 && r.json?.error?.code === 'TOO_LARGE', JSON.stringify(r.json?.error));

  const goodForm = new FormData();
  goodForm.append('file', new File([png], 'ok.png', { type: 'image/png' }));
  r = await req('POST', '/admin/uploads', { token: adminToken, body: goodForm, raw: true });
  check('upload PNG hợp lệ → 201', r.status === 201 && r.json?.data?.key?.startsWith('products/'));

  /* --- Nghiệp vụ: giá đổi sau khi thêm giỏ --- */
  const productSlug = 'but-gel-uni-ball-signo-05';
  const productId = 'seed_prod_03';
  const detailBefore = await req('GET', `/products/${productSlug}`);
  const oldPrice = detailBefore.json?.data?.price;
  const originalStock = detailBefore.json?.data?.stockQuantity;
  check('lấy giá sản phẩm seed', typeof oldPrice === 'number', `price=${oldPrice}`);

  // Đặt tồn về giá trị biết trước để test độc lập với các lần chạy trước.
  await req('PATCH', `/admin/products/${productId}/stock`, { token: adminToken, body: { stockQuantity: 50 } });
  await req('DELETE', '/cart', { token: customerToken });

  r = await req('POST', '/cart/items', { token: customerToken, body: { productId, quantity: 2 } });
  check('thêm 2 sản phẩm vào giỏ', r.status === 200 && r.json?.data?.subtotal === oldPrice * 2, JSON.stringify(r.json?.error));

  const newPrice = oldPrice + 1000;
  r = await req('PUT', `/admin/products/${productId}`, { token: adminToken, body: { price: newPrice } });
  check('admin đổi giá', r.status === 200 && r.json?.data?.price === newPrice);

  const detailAfter = await req('GET', `/products/${productSlug}`);
  check('KV cache vô hiệu sau đổi giá', detailAfter.json?.data?.price === newPrice, `price=${detailAfter.json?.data?.price}`);

  const cartAfter = await req('GET', '/cart', { token: customerToken });
  check('giỏ dùng giá mới từ D1', cartAfter.json?.data?.subtotal === newPrice * 2, `subtotal=${cartAfter.json?.data?.subtotal}`);

  const idempotencyKey = `qa-order-${stamp}`;
  r = await req('POST', '/orders', {
    token: customerToken,
    headers: { 'Idempotency-Key': idempotencyKey },
    body: { recipientName: 'QA User', recipientPhone: '0912345678', shippingAddress: '12 Dia chi QA test' },
  });
  const orderId = r.json?.data?.id;
  check('đặt hàng dùng giá mới (backend tính total)', r.status === 201 && r.json?.data?.totalAmount === newPrice * 2, JSON.stringify(r.json?.error));

  const orderDetail = await req('GET', `/orders/${orderId}`, { token: customerToken });
  check('order_items snapshot unit_price = giá mới', orderDetail.json?.data?.items?.[0]?.unitPrice === newPrice, JSON.stringify(orderDetail.json?.data?.items));

  const replay = await req('POST', '/orders', {
    token: customerToken,
    headers: { 'Idempotency-Key': idempotencyKey },
    body: { recipientName: 'QA User', recipientPhone: '0912345678', shippingAddress: '12 Dia chi QA test' },
  });
  check('replay cùng key → cùng orderId', replay.status === 200 && replay.json?.data?.id === orderId);

  const stockAfter = (await req('GET', `/products/${productSlug}`)).json?.data?.stockQuantity;
  check('tồn chỉ trừ 1 lần dù gửi đơn 2 lần', stockAfter === 48, `stock=${stockAfter}`);

  r = await req('POST', `/orders/${orderId}/cancel`, { token: customerToken });
  check('hủy đơn pending', r.status === 200 && r.json?.data?.status === 'cancelled');
  const stockCancelled = (await req('GET', `/products/${productSlug}`)).json?.data?.stockQuantity;
  check('hoàn tồn đúng sau hủy', stockCancelled === 50, `stock=${stockCancelled}`);

  /* --- Quyền dữ liệu giữa 2 user --- */
  const otherEmail = `qa_other_${stamp}@example.com`;
  const other = await req('POST', '/auth/register', {
    body: { email: otherEmail, password: 'matkhau123', fullName: 'QA Other' },
    headers: ip(22),
  });
  const otherToken = other.token;
  r = await req('GET', `/orders/${orderId}`, { token: otherToken });
  check('user khác không xem được đơn → 404', r.status === 404 && r.json?.error?.code === 'NOT_FOUND');

  /* --- Tài khoản bị khóa --- */
  const lockTarget = other.json?.data?.id;
  r = await req('PATCH', `/admin/users/${lockTarget}/lock`, { token: adminToken });
  check('admin khóa user khác', r.status === 200);
  r = await req('GET', '/cart', { token: otherToken });
  check('token của user bị khóa → 403 ACCOUNT_LOCKED', r.status === 403 && r.json?.error?.code === 'ACCOUNT_LOCKED', `status=${r.status}`);
  r = await req('POST', '/auth/login', {
    body: { email: otherEmail, password: 'matkhau123' },
    headers: ip(23),
  });
  check('đăng nhập user bị khóa → 403', r.status === 403 && r.json?.error?.code === 'ACCOUNT_LOCKED');

  /* --- Dọn dẹp dữ liệu QA --- */
  await req('PUT', `/admin/products/${productId}`, { token: adminToken, body: { price: oldPrice, stockQuantity: originalStock } });
  await req('PATCH', `/admin/users/${lockTarget}/unlock`, { token: adminToken });
  await req('DELETE', `/admin/categories/${categoryId}`, { token: adminToken });
  console.log('  (đã khôi phục giá/tồn và dọn danh mục QA)');

  /* Chạy cuối vì local Miniflare dùng chung CF-Connecting-IP cho mọi login. */
  for (const attempt of Array.from({ length: 5 }, (_, i) => i)) {
    await req('POST', '/auth/login', {
      body: { email: `nope_${attempt}_${stamp}@example.com`, password: 'wrongpass' },
    });
  }
  r = await req('POST', '/auth/login', {
    body: { email: 'nope_rate@example.com', password: 'wrongpass' },
  });
  check('brute-force → 429 TOO_MANY_ATTEMPTS', r.status === 429 && r.json?.error?.code === 'TOO_MANY_ATTEMPTS', `status=${r.status}`);

  console.log(`\nKết quả: ${passed} passed, ${failed} failed`);
  if (defects.length) {
    console.log('\nLỗi phát hiện:');
    for (const item of defects) console.log(` - ${item}`);
  }
  console.log('');
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
