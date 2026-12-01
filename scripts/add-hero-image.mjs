/**
 * Tải ảnh hero từ Wikimedia Commons, upload lên R2 và lưu URL vào file local.
 *   node scripts/add-hero-image.mjs                    # production
 *   $env:TARGET='local'; node scripts/add-hero-image.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isProd = (process.env.TARGET ?? 'prod') === 'prod';
const BASE = isProd
  ? 'https://penstore-api-production.zoro9x9x9x.workers.dev/api/v1'
  : 'http://localhost:8787/api/v1';
const credsFile = isProd ? 'backend/.production-seed.env' : 'backend/.dev.vars';

const vars = {};
for (const line of readFileSync(resolve(root, credsFile), 'utf8').split(/\r?\n/)) {
  const t = line.trim();
  const i = t.indexOf('=');
  if (i > 0 && !t.startsWith('#')) vars[t.slice(0, i).trim()] = t.slice(i + 1).trim();
}

const login = await fetch(`${BASE}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: vars.ADMIN_EMAIL, password: vars.ADMIN_PASSWORD }),
});
if (login.status !== 200) {
  console.error('Đăng nhập admin thất bại:', login.status);
  process.exit(1);
}
const token = decodeURIComponent(login.headers.get('set-cookie').match(/session=([^;]+)/)[1]);

const fileName = 'Writing_a_letter.jpg';
const source = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fileName)}?width=1600`;
let imageRes;
for (let attempt = 0; attempt < 4; attempt += 1) {
  imageRes = await fetch(source, {
    redirect: 'follow',
    headers: { 'User-Agent': 'PenStoreDemo/1.0 (image setup; contact: admin@penstore.local)' },
  });
  if (imageRes.ok) break;
  await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
}
if (!imageRes.ok) throw new Error(`Tải ảnh thất bại: ${imageRes.status}`);
const bytes = Buffer.from(await imageRes.arrayBuffer());

const form = new FormData();
form.append('file', new File([bytes], 'penstore-hero.jpg', { type: 'image/jpeg' }));
const upload = await fetch(`${BASE}/admin/uploads`, {
  method: 'POST',
  headers: { Cookie: `session=${token}` },
  body: form,
});
if (upload.status !== 201) {
  console.error('Upload thất bại:', upload.status, (await upload.text()).slice(0, 200));
  process.exit(1);
}
const payload = await upload.json();
const url = payload.data.url;

writeFileSync(resolve(root, 'backend/.hero-image.env'), `VITE_HERO_IMAGE_URL=${url}\n`);

const localEnvPath = resolve(root, 'frontend/.env.local');
let localEnv = '';
try { localEnv = readFileSync(localEnvPath, 'utf8'); } catch { /* tạo mới */ }
const lines = localEnv.split(/\r?\n/).filter((l) => l && !l.startsWith('VITE_HERO_IMAGE_URL='));
writeFileSync(localEnvPath, [...lines, `VITE_HERO_IMAGE_URL=${url}`, ''].join('\n'));

console.log('HERO_IMAGE_URL=', url);
