/**
 * Kiểm tra thực tế sau deploy production.
 *   node scripts/production-verify.mjs
 * Credentials đọc từ backend/.production-seed.env (gitignored), không in ra log.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE =
  process.env.PENSTORE_API_URL ??
  'https://penstore-api-production.zoro9x9x9x.workers.dev/api/v1';
const PAGES_ORIGIN = process.env.PENSTORE_PAGES_ORIGIN ?? 'https://penstore.pages.dev';

const secrets = {};
for (const line of readFileSync(resolve(root, 'backend/.production-seed.env'), 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  const i = trimmed.indexOf('=');
  if (i > 0) secrets[trimmed.slice(0, i).trim()] = trimmed.slice(i + 1).trim();
}

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); }
}

async function req(method, path, options = {}) {
  const headers = { ...(options.headers ?? {}) };
  if (options.token) headers.Cookie = `session=${options.token}`;
  if (options.body !== undefined && !options.raw) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: options.raw ? options.body : options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
  const m = (response.headers.get('set-cookie') ?? '').match(/session=([^;]+)/);
  return { status: response.status, json, text, headers: response.headers, token: m ? decodeURIComponent(m[1]) : options.token };
}

async function main() {
  console.log(`\nPenStore production verify → ${BASE}\n`);

  let r = await req('GET', '/health');
  check('health / D1+KV+R2', r.status === 200 && Object.values(r.json?.data?.services ?? {}).every(Boolean), JSON.stringify(r.json?.error));

  r = await req('GET', '/products?limit=5');
  const productCount = r.json?.data?.meta?.total ?? 0;
  check('sản phẩm từ D1 production', r.status === 200 && productCount >= 12, `total=${productCount}`);

  r = await req('GET', '/categories');
  check('danh mục từ D1 production', r.status === 200 && (r.json?.data?.length ?? 0) >= 6, `count=${r.json?.data?.length}`);

  r = await req('OPTIONS', '/products', { headers: { Origin: PAGES_ORIGIN, 'Access-Control-Request-Method': 'GET' } });
  check('CORS cho Pages origin', r.headers.get('access-control-allow-origin') === PAGES_ORIGIN, r.headers.get('access-control-allow-origin') ?? 'none');

  r = await req('POST', '/auth/login', { body: { email: secrets.ADMIN_EMAIL, password: secrets.ADMIN_PASSWORD } });
  const adminToken = r.token;
  check('đăng nhập admin production', r.status === 200 && r.json?.data?.role === 'admin', `status=${r.status} code=${r.json?.error?.code ?? 'none'}`);

  r = await req('POST', '/auth/login', { body: { email: secrets.CUSTOMER_EMAIL, password: secrets.CUSTOMER_PASSWORD } });
  const customerToken = r.token;
  check('đăng nhập customer production', r.status === 200 && r.json?.data?.role === 'customer', `status=${r.status}`);
  if (!adminToken || !customerToken) {
    console.log('\nKhông có token → dừng các bước còn lại.');
    process.exitCode = 1;
    return;
  }

  /* R2: upload ảnh thật, attach vào sản phẩm tạm, tải về, rồi dọn */
  const cat = await req('GET', '/categories');
  const categoryId = cat.json?.data?.[0]?.id;
  const tempProduct = await req('POST', '/admin/products', {
    token: adminToken,
    body: { categoryId, name: 'QA deploy product', slug: `qa-deploy-${Date.now().toString(36)}`, price: 1000, stockQuantity: 5, isActive: false },
  });
  const tempId = tempProduct.json?.data?.id;
  check('tạo sản phẩm tạm để test R2', tempProduct.status === 201 && Boolean(tempId));

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const form = new FormData();
  form.append('file', new File([png], 'qa-deploy.png', { type: 'image/png' }));
  const upload = await req('POST', '/admin/uploads', { token: adminToken, body: form, raw: true });
  check('upload ảnh lên R2 production', upload.status === 201 && upload.json?.data?.key?.startsWith('products/'), JSON.stringify(upload.json?.error));

  if (upload.json?.data?.key && tempId) {
    const attach = await req('POST', `/admin/products/${tempId}/images`, {
      token: adminToken,
      body: { imageKeys: [upload.json.data.key] },
    });
    const imageUrl = attach.json?.data?.images?.[0]?.url;
    check('lưu image_key vào D1', Boolean(imageUrl));
    if (imageUrl) {
      const imageRes = await fetch(imageUrl);
      check('ảnh tải được từ URL production', imageRes.status === 200 && (imageRes.headers.get('content-type') ?? '').includes('image/'), `status=${imageRes.status}`);
    }
    const imageId = attach.json?.data?.images?.[0]?.id;
    if (imageId) await req('DELETE', `/admin/products/${tempId}/images/${imageId}`, { token: adminToken });
  }
  if (tempId) await req('DELETE', `/admin/products/${tempId}`, { token: adminToken });

  /* KV: đổi giá → detail phải trả giá mới ngay (cache invalidated) */
  const detailBefore = await req('GET', '/products/but-gel-uni-ball-signo-05');
  const oldPrice = detailBefore.json?.data?.price;
  const newPrice = oldPrice + 500;
  await req('PUT', '/admin/products/seed_prod_03', { token: adminToken, body: { price: newPrice } });
  const detailAfter = await req('GET', '/products/but-gel-uni-ball-signo-05');
  check('KV cache invalidated sau đổi giá', detailAfter.json?.data?.price === newPrice, `${oldPrice} → ${detailAfter.json?.data?.price}`);
  await req('PUT', '/admin/products/seed_prod_03', { token: adminToken, body: { price: oldPrice } });

  /* Đơn hàng thử nghiệm COD */
  await req('DELETE', '/cart', { token: customerToken });
  const add = await req('POST', '/cart/items', { token: customerToken, body: { productId: 'seed_prod_03', quantity: 1 } });
  check('thêm vào giỏ production', add.status === 200);

  const idem = `prod-test-${Date.now()}`;
  const order = await req('POST', '/orders', {
    token: customerToken,
    headers: { 'Idempotency-Key': idem },
    body: { recipientName: 'QA Production', recipientPhone: '0912345678', shippingAddress: 'Dia chi test production' },
  });
  const orderId = order.json?.data?.id;
  check('đặt hàng thử nghiệm thành công', order.status === 201 && Boolean(orderId), JSON.stringify(order.json?.error));

  if (orderId) {
    const detail = await req('GET', `/orders/${orderId}`, { token: customerToken });
    check('đọc đơn thử nghiệm từ D1', detail.status === 200 && detail.json?.data?.items?.length === 1);
    console.log(`\nORDER_ID_FOR_DB_CHECK=${orderId}`);
  }

  console.log(`\nKết quả: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
