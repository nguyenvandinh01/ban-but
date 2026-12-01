/** Kiểm tra frontend production bằng Chrome headless + CDP (không cần credentials). */
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const BASE = process.env.PENSTORE_PAGES_ORIGIN ?? 'https://penstore.pages.dev';
const PORT = 9226;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const child = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${join(tmpdir(), `penstore-prod-browser-${Date.now()}`)}`,
  'about:blank',
], { stdio: 'ignore' });

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
  if (ok) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); }
};

async function main() {
  let target;
  for (let i = 0; i < 30; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch { /* wait */ }
    await sleep(500);
  }
  if (!target) throw new Error('Không kết nối được Chrome');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 1;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push('console error');
    if (msg.method === 'Runtime.exceptionThrown') errors.push('exception');
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const n = id++;
    pending.set(n, { res, rej });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return r.result.value;
  };
  const goto = async (path) => { await send('Page.navigate', { url: `${BASE}${path}` }); await sleep(3500); };

  await send('Runtime.enable');
  await send('Page.enable');
  console.log(`\nProduction browser check → ${BASE}\n`);

  await goto('/');
  const heroBackground = await evaluate(
    `(() => { const el = document.querySelector('section [aria-hidden="true"]'); return el ? getComputedStyle(el).backgroundImage : ''; })()`,
  );
  check('hero có ảnh nền từ R2', heroBackground.includes('/images/products/'), heroBackground.slice(0, 120));
  let text = await evaluate('document.body.innerText');
  check(
    'trang chủ render sản phẩm thật từ API',
    text.includes('Sản phẩm nổi bật') && text.includes('Thêm') && text.includes('Tồn kho:'),
    text.slice(0, 120).replace(/\n/g, ' '),
  );

  await goto('/products');
  text = await evaluate('document.body.innerText');
  check('trang products hiển thị dữ liệu production', text.includes('Bút gel Uni-ball Signo 0.5'));
  const imageCount = await evaluate(
    `[...document.querySelectorAll('img')].filter(img => img.src.includes('/images/products/')).length`,
  );
  check('trang products hiển thị ảnh thật từ R2', imageCount >= 4, `count=${imageCount}`);

  await goto('/search?q=gel');
  text = await evaluate('document.body.innerText');
  check('tìm kiếm production hoạt động', text.includes('Tìm thấy') && text.includes('gel'));

  check('không có JS console error', errors.length === 0, errors.join(', '));
  console.log(`\nKết quả: ${passed} passed, ${failed} failed\n`);
  ws.close();
  if (failed > 0) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => child.kill('SIGKILL'));
