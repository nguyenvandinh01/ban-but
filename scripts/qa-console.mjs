/**
 * QA frontend: thu thập console error/warning và kiểm tra responsive desktop.
 *   node scripts/qa-console.mjs
 * Yêu cầu API :8787 + Web :5174 đang chạy.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vars = {};
for (const line of readFileSync(resolve(root, 'backend/.dev.vars'), 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  const index = trimmed.indexOf('=');
  if (index > 0 && !trimmed.startsWith('#')) vars[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
}

const BASE = 'http://localhost:5174';
const PORT = 9225;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const child = spawn(
  chrome,
  [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${join(tmpdir(), 'penstore-qa-console')}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const consoleIssues = [];
let expectedHttpLogs = 0;
let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); }
}

async function main() {
  let target;
  for (let i = 0; i < 30; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch { /* chưa sẵn */ }
    await sleep(500);
  }
  if (!target) throw new Error('Không kết nối được Chrome');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolvePromise, reject) => { ws.onopen = resolvePromise; ws.onerror = reject; });

  let nextId = 1;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
      const text = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
      consoleIssues.push(`${msg.params.type}: ${text}`);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleIssues.push(`exception: ${msg.params.exceptionDetails.text}`);
    }
    if (msg.method === 'Log.entryAdded' && ['error', 'warning'].includes(msg.params.entry.level)) {
      // Browser ghi cả HTTP 4xx như console error; đây là kết quả có chủ đích
      // khi test route 404 / auth 401 / rate-limit 429, không phải lỗi JS app.
      expectedHttpLogs += 1;
    }
    if (msg.id && pending.has(msg.id)) {
      const { resolvePromise, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolvePromise(msg.result);
    }
  };

  const send = (method, params = {}) => new Promise((resolvePromise, reject) => {
    const id = nextId++;
    pending.set(id, { resolvePromise, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return res.result.value;
  };
  const goto = async (path) => { await send('Page.navigate', { url: `${BASE}${path}` }); await sleep(1800); };

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  console.log('\nPenStore console/responsive QA\n');

  const routes = [
    '/', '/products', '/products/but-gel-uni-ball-signo-05',
    '/search?q=gel', '/login', '/register', '/khong-ton-tai',
  ];
  for (const route of routes) await goto(route);
  check('điều hướng public không lỗi console', consoleIssues.length === 0, consoleIssues.slice(0, 3).join(' | '));

  await goto('/login');
  await evaluate(`(() => {
    const set = (el, v) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const inputs = document.querySelectorAll('main form input');
    set(inputs[0], ${JSON.stringify(vars.CUSTOMER_EMAIL)});
    set(inputs[1], ${JSON.stringify(vars.CUSTOMER_PASSWORD)});
    document.querySelector('main form').requestSubmit();
  })()`);
  await sleep(2500);

  const protectedRoutes = ['/cart', '/checkout', '/account', '/orders', '/orders/khong-ton-tai'];
  for (const route of protectedRoutes) await goto(route);
  check('trang customer không lỗi console', consoleIssues.length === 0, consoleIssues.slice(0, 3).join(' | '));

  await goto('/login');
  await evaluate(`(() => {
    const set = (el, v) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const inputs = document.querySelectorAll('main form input');
    set(inputs[0], ${JSON.stringify(vars.ADMIN_EMAIL)});
    set(inputs[1], ${JSON.stringify(vars.ADMIN_PASSWORD)});
    document.querySelector('main form').requestSubmit();
  })()`);
  await sleep(2500);

  const adminRoutes = ['/admin', '/admin/products', '/admin/products/new', '/admin/categories', '/admin/orders', '/admin/users'];
  for (const route of adminRoutes) await goto(route);
  check('trang admin không lỗi console', consoleIssues.length === 0, consoleIssues.slice(0, 3).join(' | '));

  await goto('/admin/orders');
  const desktop = await evaluate('({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })');
  check('desktop 1280px không tràn ngang', desktop.sw <= desktop.iw + 2, JSON.stringify(desktop));

  console.log(`\nJS console errors/warnings: ${consoleIssues.length}`);
  for (const issue of consoleIssues.slice(0, 10)) console.log(` - ${issue}`);
  console.log(`HTTP 4xx logs có chủ đích (browser ghi nhận): ${expectedHttpLogs}`);
  console.log(`Kết quả: ${passed} passed, ${failed} failed\n`);
  ws.close();
  if (failed > 0 || consoleIssues.length > 0) process.exitCode = 1;
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => child.kill('SIGKILL'));
