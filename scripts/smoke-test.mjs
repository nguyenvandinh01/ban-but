/**
 * Smoke test API PenStore (chạy với API local đã khởi động).
 *   npm run test:smoke -w @penstore/api
 * Đọc credentials từ backend/.dev.vars; không hardcode secret.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.PENSTORE_API_URL ?? 'http://localhost:8787/api/v1';
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vars = {};
try {
  for (const line of readFileSync(resolve(projectRoot, 'backend/.dev.vars'), 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index > 0) vars[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
  }
} catch {
  /* bỏ qua */
}

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function request(method, path, options = {}) {
  const headers = { ...(options.headers ?? {}) };
  if (options.token) headers.Cookie = `session=${options.token}`;
  if (options.body && !options.formData) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: options.formData
      ? options.formData
      : options.body
        ? JSON.stringify(options.body)
        : undefined,
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  const cookie = response.headers.get('set-cookie') ?? '';
  const tokenMatch = cookie.match(/session=([^;]+)/);
  return {
    status: response.status,
    json,
    token: tokenMatch ? decodeURIComponent(tokenMatch[1]) : options.token,
  };
}

function session(response) {
  return response.token;
}

const unique = Date.now().toString(36);
const slugSuffix = unique.toLowerCase();

console.log(`\nPenStore smoke test → ${BASE}\n`);

/* 1. Health & public read */
console.log('[1] Health & dữ liệu công khai');
let res = await request('GET', '/health');
check('health 200 + 3 binding sẵn sàng', res.status === 200 && res.json?.data?.services?.d1 === true && res.json?.data?.services?.kv === true && res.json?.data?.services?.r2 === true);

res = await request('GET', '/products?page=1&limit=5');
check('GET /products phân trang', res.status === 200 && res.json?.data?.items?.length === 5 && res.json?.data?.meta?.total >= 12, JSON.stringify(res.json?.error));

res = await request('GET', '/products?q=gel&sort=price_asc&limit=3');
check('tìm kiếm + sắp xếp giá tăng', res.status === 200 && res.json?.data?.items?.length > 0);

const allPrices = res.json.data.items.map((item) => item.price);
check('sắp xếp price_asc đúng', allPrices.every((price, index) => index === 0 || allPrices[index - 1] <= price));

res = await request('GET', '/products?category=but-gel');
check('lọc theo danh mục slug', res.status === 200 && res.json?.data?.items?.every((item) => item.categoryId === 'seed_cat_02'));

res = await request('GET', '/products?minPrice=20000&maxPrice=30000');
check('lọc theo khoảng giá', res.status === 200 && res.json?.data?.items?.every((item) => item.price >= 20000 && item.price <= 30000));

res = await request('GET', '/products/but-gel-uni-ball-signo-05');
check('chi tiết sản phẩm theo slug', res.status === 200 && res.json?.data?.slug === 'but-gel-uni-ball-signo-05');

res = await request('GET', '/categories');
check('danh sách danh mục có productCount', res.status === 200 && res.json?.data?.length >= 6 && typeof res.json.data[0].productCount === 'number');

res = await request('GET', '/categories/but-gel');
check('chi tiết danh mục', res.status === 200 && res.json?.data?.slug === 'but-gel');

res = await request('GET', '/products/khong-ton-tai');
check('404 sản phẩm không tồn tại', res.status === 404 && res.json?.error?.code === 'NOT_FOUND');

/* 2. Validation */
console.log('\n[2] Validation & lỗi đầu vào');
res = await request('POST', '/auth/register', { body: { email: 'not-an-email', password: '123' } });
check('Zod chặn email/sai mật khẩu', res.status === 400 && res.json?.error?.code === 'VALIDATION_ERROR');

res = await request('GET', '/products?page=0&limit=999');
check('Zod chặn page=0 & limit>48', res.status === 400 && res.json?.error?.code === 'VALIDATION_ERROR');

res = await request('GET', '/cart');
check('chưa đăng nhập → 401', res.status === 401 && res.json?.error?.code === 'UNAUTHORIZED');

/* 3. Auth */
console.log('\n[3] Xác thực & phân quyền');
const email = `test_${unique}@penstore.local`;
res = await request('POST', '/auth/register', {
  body: { email, password: 'matkhau123', fullName: 'Khách Test', phone: '0912345678' },
});
check('đăng ký 201 + cookie', res.status === 201 && Boolean(session(res)));
let customerToken = session(res);

res = await request('POST', '/auth/register', {
  body: { email, password: 'matkhau123', fullName: 'Khách Test' },
});
check('đăng ký trùng email → 409', res.status === 409 && res.json?.error?.code === 'EMAIL_EXISTS');

res = await request('POST', '/auth/login', { body: { email, password: 'sai-mat-khau' } });
check('sai mật khẩu → 401 INVALID_CREDENTIALS', res.status === 401 && res.json?.error?.code === 'INVALID_CREDENTIALS');

res = await request('POST', '/auth/login', { body: { email, password: 'matkhau123' } });
check('đăng nhập thành công', res.status === 200 && Boolean(session(res)));
customerToken = session(res);

res = await request('GET', '/auth/me', { token: customerToken });
check('GET /auth/me đúng user', res.status === 200 && res.json?.data?.email === email && res.json?.data?.role === 'customer');

res = await request('PATCH', '/users/me', { token: customerToken, body: { fullName: 'Khách Đã Đổi' } });
check('cập nhật profile', res.status === 200 && res.json?.data?.fullName === 'Khách Đã Đổi');

res = await request('GET', '/admin/products', { token: customerToken });
check('customer gọi admin → 403', res.status === 403 && res.json?.error?.code === 'FORBIDDEN');

res = await request('GET', '/admin/products');
check('không đăng nhập gọi admin → 401', res.status === 401);

res = await request('POST', '/auth/login', { body: { email: vars.ADMIN_EMAIL, password: vars.ADMIN_PASSWORD } });
check('đăng nhập admin seed', res.status === 200 && res.json?.data?.role === 'admin');
const adminToken = session(res);

/* 4. Admin products/categories */
console.log('\n[4] Quản lý danh mục & sản phẩm (admin)');
const catSlug = `danh-muc-test-${slugSuffix}`;
res = await request('POST', '/admin/categories', { token: adminToken, body: { name: `Danh mục test ${unique}`, slug: catSlug } });
check('tạo danh mục', res.status === 201 && res.json?.data?.slug === catSlug);
const categoryId = res.json?.data?.id;

res = await request('POST', '/admin/categories', { token: adminToken, body: { name: 'Trùng', slug: catSlug } });
check('trùng slug danh mục → 409', res.status === 409 && res.json?.error?.code === 'SLUG_EXISTS');

const prodSlug = `but-test-${slugSuffix}`;
res = await request('POST', '/admin/products', {
  token: adminToken,
  body: { categoryId, name: 'Bút test', slug: prodSlug, price: 12345, stockQuantity: 10, isActive: true },
});
check('tạo sản phẩm', res.status === 201 && res.json?.data?.price === 12345);
const productId = res.json?.data?.id;

res = await request('PUT', `/admin/products/${productId}`, { token: adminToken, body: { price: 15000, stockQuantity: 12 } });
check('sửa giá/tồn sản phẩm', res.status === 200 && res.json?.data?.price === 15000);

res = await request('GET', `/products/${prodSlug}`);
check('cache invalidation sau sửa giá', res.status === 200 && res.json?.data?.price === 15000, `price=${res.json?.data?.price}`);

res = await request('PATCH', `/admin/products/${productId}/stock`, { token: adminToken, body: { stockQuantity: 8 } });
check('cập nhật tồn kho', res.status === 200 && res.json?.data?.stockQuantity === 8);

/* 5. Upload R2 */
console.log('\n[5] Upload & xóa ảnh (R2)');
const pngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const file = new File([Buffer.from(pngBase64, 'base64')], 'pen.png', { type: 'image/png' });
const formData = new FormData();
formData.append('file', file);
res = await request('POST', '/admin/uploads', { token: adminToken, formData });
check('upload ảnh lên R2', res.status === 201 && res.json?.data?.key?.startsWith('products/'), JSON.stringify(res.json?.error));
const imageKey = res.json?.data?.key;

res = await request('POST', `/admin/products/${productId}/images`, {
  token: adminToken,
  body: { imageKeys: [imageKey] },
});
check('gắn ảnh vào sản phẩm', res.status === 200 && res.json?.data?.images?.length === 1);

const imageId = res.json?.data?.images?.[0]?.id;
res = await request('DELETE', `/admin/products/${productId}/images/${imageId}`, { token: adminToken });
check('xóa ảnh sản phẩm', res.status === 200 && res.json?.data?.images?.length === 0);

const badForm = new FormData();
badForm.append('file', new File([Buffer.from('hello')], 'bad.txt', { type: 'text/plain' }));
res = await request('POST', '/admin/uploads', { token: adminToken, formData: badForm });
check('chặn file không phải ảnh', res.status === 400 && res.json?.error?.code === 'INVALID_TYPE');

/* 6. Cart & order */
console.log('\n[6] Giỏ hàng & đặt hàng');
res = await request('POST', '/cart/items', { token: customerToken, body: { productId, quantity: 2 } });
check('thêm vào giỏ', res.status === 200 && res.json?.data?.subtotal === 30000);

res = await request('POST', '/cart/items', { token: customerToken, body: { productId, quantity: 999 } });
check('chặn thêm vượt tồn', res.status === 409 && res.json?.error?.code === 'OUT_OF_STOCK');

res = await request('PUT', `/cart/items/${productId}`, { token: customerToken, body: { quantity: 3 } });
check('cập nhật số lượng', res.status === 200 && res.json?.data?.subtotal === 45000);

const orderBody = { recipientName: 'Khách Test', recipientPhone: '0912345678', shippingAddress: '12 Nguyễn Du, Thái Nguyên' };
const idemKey = `idem-${unique}`;
res = await request('POST', '/orders', { token: customerToken, body: orderBody, headers: { 'Idempotency-Key': idemKey } });
check('đặt hàng 201', res.status === 201 && res.json?.data?.status === 'pending' && res.json?.data?.totalAmount === 45000, JSON.stringify(res.json?.error));
const orderId = res.json?.data?.id;

res = await request('POST', '/orders', { token: customerToken, body: orderBody, headers: { 'Idempotency-Key': idemKey } });
check('gửi lại cùng Idempotency-Key → replay', res.status === 200 && res.json?.data?.id === orderId && res.json?.message?.includes('idempotent'));

res = await request('POST', '/orders', { token: customerToken, body: orderBody });
check('thiếu Idempotency-Key → 400', res.status === 400 && res.json?.error?.code === 'VALIDATION_ERROR');

res = await request('GET', `/products/${prodSlug}`);
check('tồn kho đã bị trừ sau đặt hàng', res.status === 200 && res.json?.data?.stockQuantity === 5, `stock=${res.json?.data?.stockQuantity}`);

res = await request('GET', '/cart', { token: customerToken });
check('giỏ đã sạch sau đặt hàng', res.status === 200 && res.json?.data?.items?.length === 0);

res = await request('POST', '/orders', { token: customerToken, body: orderBody, headers: { 'Idempotency-Key': `idem2-${unique}` } });
check('giỏ rỗng → CART_EMPTY', res.status === 400 && res.json?.error?.code === 'CART_EMPTY');

res = await request('GET', '/orders', { token: customerToken });
check('lịch sử đơn của khách', res.status === 200 && res.json?.data?.items?.length === 1);

res = await request('GET', '/orders/history', { token: customerToken });
check('alias /orders/history', res.status === 200 && res.json?.data?.items?.length === 1);

res = await request('GET', `/orders/${orderId}`, { token: customerToken });
check('chi tiết đơn kèm items', res.status === 200 && res.json?.data?.items?.length === 1);

res = await request('GET', '/admin/orders', { token: customerToken });
check('customer không xem được đơn của mọi người', res.status === 403);

/* 7. Order status */
console.log('\n[7] Trạng thái đơn & hoàn tồn');
res = await request('GET', '/admin/orders', { token: adminToken });
check('admin xem tất cả đơn', res.status === 200 && res.json?.data?.meta?.total >= 1);

res = await request('PATCH', `/admin/orders/${orderId}/status`, { token: adminToken, body: { status: 'shipping' } });
check('chuyển sai luồng → 409', res.status === 409 && res.json?.error?.code === 'INVALID_STATUS_TRANSITION');

for (const status of ['confirmed', 'shipping', 'completed']) {
  res = await request('PATCH', `/admin/orders/${orderId}/status`, { token: adminToken, body: { status } });
  check(`chuyển trạng thái → ${status}`, res.status === 200 && res.json?.data?.status === status);
}

res = await request('POST', `/admin/orders/${orderId}/restock`, { token: adminToken });
check('đơn completed không hoàn tồn', res.status === 404 || res.status === 409);

/* Đơn thứ 2 để test hủy */
await request('POST', '/cart/items', { token: customerToken, body: { productId, quantity: 2 } });
res = await request('POST', '/orders', {
  token: customerToken,
  body: orderBody,
  headers: { 'Idempotency-Key': `cancel-${unique}` },
});
const cancelOrderId = res.json?.data?.id;
check('tạo đơn để hủy', res.status === 201 && Boolean(cancelOrderId));

res = await request('GET', `/products/${prodSlug}`);
const stockBeforeCancel = res.json?.data?.stockQuantity;

res = await request('POST', `/orders/${cancelOrderId}/cancel`, { token: customerToken });
check('khách hủy đơn pending', res.status === 200 && res.json?.data?.status === 'cancelled');

res = await request('GET', `/products/${prodSlug}`);
check('hoàn tồn sau hủy', res.json?.data?.stockQuantity === stockBeforeCancel + 2, `${stockBeforeCancel} → ${res.json?.data?.stockQuantity}`);

res = await request('POST', `/admin/orders/${cancelOrderId}/restock`, { token: adminToken });
check('không hoàn tồn trùng', res.status === 409 && res.json?.error?.code === 'ALREADY_RESTOCKED');

/* 8. Lock / unlock */
console.log('\n[8] Khóa & mở khóa tài khoản');
const me = await request('GET', '/auth/me', { token: customerToken });
const customerId = me.json?.data?.id;

res = await request('PATCH', `/admin/users/${customerId}/lock`, { token: adminToken });
check('admin khóa tài khoản', res.status === 200);

res = await request('GET', '/cart', { token: customerToken });
check('tài khoản bị khóa → 403', res.status === 403 && res.json?.error?.code === 'ACCOUNT_LOCKED');

const adminMe = await request('GET', '/auth/me', { token: adminToken });
res = await request('PATCH', `/admin/users/${adminMe.json.data.id}/lock`, { token: adminToken });
check('không thể khóa chính mình', res.status === 409 && res.json?.error?.code === 'CANNOT_LOCK_SELF');

res = await request('PATCH', `/admin/users/${customerId}/unlock`, { token: adminToken });
check('admin mở khóa', res.status === 200);

res = await request('GET', '/cart', { token: customerToken });
check('dùng lại được sau mở khóa', res.status === 200);

/* 9. Xóa mềm & danh mục đang dùng */
console.log('\n[9] Xóa mềm & ràng buộc');
res = await request('DELETE', `/admin/categories/${categoryId}`, { token: adminToken });
check('không xóa danh mục đang có sản phẩm', res.status === 409 && res.json?.error?.code === 'CATEGORY_IN_USE');

res = await request('DELETE', `/admin/products/${productId}`, { token: adminToken });
check('xóa mềm sản phẩm', res.status === 200 && res.json?.data?.isActive === false);

res = await request('GET', `/products/${prodSlug}`);
check('sản phẩm đã xóa không còn công khai', res.status === 404);

/* 10. Logout */
console.log('\n[10] Đăng xuất');
res = await request('POST', '/auth/logout', { token: customerToken });
check('logout trả cookie xóa', res.status === 200 && (res.token === undefined || res.token === customerToken));

console.log(`\nKết quả: ${passed} passed, ${failed} failed`);
if (failures.length) {
  console.log('\nChi tiết lỗi:');
  for (const item of failures) console.log(` - ${item}`);
  process.exit(1);
}
