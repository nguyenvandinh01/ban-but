/**
 * Kiểm tra luồng đăng nhập thật trên production qua Chrome CDP.
 * Đọc credentials từ backend/.production-seed.env (gitignored), không in secret.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vars = {};
for (const line of readFileSync(resolve(root, 'backend/.production-seed.env'), 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('=');
  if (i > 0) vars[line.slice(0, i)] = line.slice(i + 1);
}
const BASE = 'https://penstore.pages.dev';
const PORT = 9227;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const child = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${join(tmpdir(), `penstore-login-check-${Date.now()}`)}`,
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
  console.log('\nProduction login flow check\n');

  await goto('/login');
  await evaluate(`(() => {
    const set = (el, v) => {
      const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const inputs = document.querySelectorAll('main form input');
    set(inputs[0], ${JSON.stringify(vars.CUSTOMER_EMAIL)});
    set(inputs[1], ${JSON.stringify(vars.CUSTOMER_PASSWORD)});
    document.querySelector('main form').requestSubmit();
  })()`);
  await sleep(5000);

  const path = await evaluate('location.pathname');
  check('đăng nhập xong không quay lại /login', path !== '/login', `path=${path}`);
  check('chuyển tới /account', path === '/account', `path=${path}`);

  let text = await evaluate('document.body.innerText');
  check('hiện thông tin tài khoản thật', text.includes('Tài khoản của tôi') || text.includes('Khách mẫu'), text.slice(0, 100).replace(/\n/g, ' '));

  // Reload và điều hướng tiếp: cookie phải được gửi kèm fetch cross-site.
  await send('Page.reload');
  await sleep(4000);
  const pathAfterReload = await evaluate('location.pathname');
  check('reload vẫn giữ đăng nhập', pathAfterReload === '/account', `path=${pathAfterReload}`);

  await goto('/cart');
  const pathCart = await evaluate('location.pathname');
  text = await evaluate('document.body.innerText');
  check('vào /cart không bị đẩy về login', pathCart === '/cart' && !text.includes('Chào mừng bạn quay lại'), `path=${pathCart}`);

  check('không có JS console error', errors.length === 0, errors.join(', '));
  console.log(`\nKết quả: ${passed} passed, ${failed} failed\n`);
  ws.close();
  if (failed > 0) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => child.kill('SIGKILL'));
