/**
 * Tải ảnh bút từ Wikimedia Commons (CC/CC0), upload lên R2 qua API admin,
 * rồi gắn vào 12 sản phẩm seed. Không dùng URL hotlink hay ảnh giả.
 *
 *   TARGET=local  node scripts/add-product-images.mjs     # API localhost:8787
 *   TARGET=prod   node scripts/add-product-images.mjs     # API production
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isProd = (process.env.TARGET ?? 'prod') === 'prod';
const BASE = isProd
  ? 'https://penstore-api-production.zoro9x9x9x.workers.dev/api/v1'
  : 'http://localhost:8787/api/v1';
const envFile = isProd ? 'backend/.production-seed.env' : 'backend/.dev.vars';

const vars = {};
for (const line of readFileSync(resolve(root, envFile), 'utf8').split(/\r?\n/)) {
  const t = line.trim();
  const i = t.indexOf('=');
  if (i > 0 && !t.startsWith('#')) vars[t.slice(0, i).trim()] = t.slice(i + 1).trim();
}

// Ảnh đại diện theo nhóm sản phẩm (không phải ảnh catalogue chính xác từng mã hàng).
const images = [
  { productId: 'seed_prod_01', file: 'Paper_Mate_Reynolds_045_Ballpoint_pen_0.5mm_(4).jpg' },
  { productId: 'seed_prod_02', file: 'Parker_Frontier_Ball-point_Pen.jpg' },
  { productId: 'seed_prod_03', file: 'Gel_pen_versus_ballpoint_pen.jpg' },
  { productId: 'seed_prod_04', file: 'Pilot_Dr._Grip_Gel_Pen.JPG' },
  { productId: 'seed_prod_05', file: 'Moonman_M2_pen.jpg' },
  { productId: 'seed_prod_06', file: 'STABILO_BOSS_Original1.jpg' },
  { productId: 'seed_prod_07', file: 'Highlighter_pen_-photocopied_text-9Mar2009.jpg' },
  { productId: 'seed_prod_08', file: 'Parker_Vector_Stainless_Steel_Ballpoint_Pen.jpg' },
  { productId: 'seed_prod_09', file: 'Fountain_pen.jpg' },
  { productId: 'seed_prod_10', file: 'A_green_Hero_329_Fountain_Pen.jpg' },
  { productId: 'seed_prod_11', file: 'Tip_of_a_ballpoint_pen.jpg' },
  { productId: 'seed_prod_12', file: 'Origami_pencil_pen_holder.jpg' },
];

async function req(method, path, options = {}) {
  const headers = { ...(options.headers ?? {}) };
  if (options.token) headers.Cookie = `session=${options.token}`;
  if (options.body !== undefined && !options.raw) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: options.raw ? options.body : options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* ignore */ }
  const m = (res.headers.get('set-cookie') ?? '').match(/session=([^;]+)/);
  return { status: res.status, json, text, token: m ? decodeURIComponent(m[1]) : options.token };
}

async function main() {
  console.log(`\nAdd product images → ${isProd ? 'PRODUCTION' : 'LOCAL'}\n`);

  const login = await req('POST', '/auth/login', {
    body: { email: vars.ADMIN_EMAIL, password: vars.ADMIN_PASSWORD },
  });
  if (login.status !== 200 || !login.token) {
    console.error('Đăng nhập admin thất bại:', login.text.slice(0, 200));
    process.exitCode = 1;
    return;
  }
  const adminToken = login.token;

  let added = 0;
  let skipped = 0;
  let failed = 0;

  const only = process.env.ONLY;
  for (const { productId, file } of images) {
    if (only && productId !== only) continue;
    try {
      const detail = await req('GET', `/products/${productId}`);
      // API only exposes detail by slug; lấy slug từ danh sách nếu cần.
      let existingImages = detail.json?.data?.images;
      if (detail.status !== 200) {
        const list = await req('GET', '/products?limit=48');
        const product = list.json?.data?.items?.find((p) => p.id === productId);
        if (!product) throw new Error('không tìm thấy sản phẩm');
        const bySlug = await req('GET', `/products/${product.slug}`);
        existingImages = bySlug.json?.data?.images;
      }
      if (existingImages && existingImages.length > 0) {
        if (process.env.REPLACE !== '1') {
          skipped += 1;
          console.log(`  - ${productId}: đã có ảnh, bỏ qua`);
          continue;
        }
        for (const image of existingImages) {
          await req('DELETE', `/admin/products/${productId}/images/${image.id}`, {
            token: adminToken,
          });
        }
      }

      const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=800`;
      const imageRes = await fetch(url, { redirect: 'follow' });
      if (!imageRes.ok) throw new Error(`tải ảnh lỗi ${imageRes.status}`);
      const bytes = Buffer.from(await imageRes.arrayBuffer());
      const contentType = imageRes.headers.get('content-type') ?? 'image/jpeg';

      const form = new FormData();
      form.append('file', new File([bytes], file.replace(/[^\w.-]/g, '_'), { type: contentType }));

      const upload = await req('POST', '/admin/uploads', {
        token: adminToken,
        body: form,
        raw: true,
      });
      if (upload.status !== 201) throw new Error(`upload lỗi: ${upload.text.slice(0, 120)}`);

      const attach = await req('POST', `/admin/products/${productId}/images`, {
        token: adminToken,
        body: { imageKeys: [upload.json.data.key] },
      });
      if (attach.status !== 200) throw new Error(`attach lỗi: ${attach.text.slice(0, 120)}`);

      added += 1;
      console.log(`  ✓ ${productId} ← ${file}`);
    } catch (error) {
      failed += 1;
      console.log(`  ✗ ${productId}: ${error.message}`);
    }
  }

  console.log(`\nKết quả: added=${added} skipped=${skipped} failed=${failed}\n`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
