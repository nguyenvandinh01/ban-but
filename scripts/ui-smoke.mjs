/**
 * Kiểm tra tương tác UI bằng Chrome headless qua CDP (không cần dependency mới).
 *   node scripts/ui-smoke.mjs
 * Yêu cầu: API :8787 và Web :5174 đang chạy.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vars = {};
for (const line of readFileSync(resolve(projectRoot, 'backend/.dev.vars'), 'utf8').split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const index = trimmed.indexOf('=');
  if (index > 0) vars[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
}

const BASE = process.env.PENSTORE_WEB_URL ?? 'http://localhost:5174';
const PORT = 9223;
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const child = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${join(tmpdir(), 'penstore-cdp')}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

async function getTarget() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const targets = await response.json();
      const page = targets.find((target) => target.type === 'page');
      if (page) return page;
    } catch {
      /* chưa sẵn sàng */
    }
    await sleep(500);
  }
  throw new Error('Không kết nối được Chrome debugging port');
}

const setNativeValue = (selector, index, value) => `
  (() => {
    const el = document.querySelectorAll(${JSON.stringify(selector)})[${index}];
    if (!el) return false;
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()
`;

async function main() {
  const target = await getTarget();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let nextId = 1;
  let simulateApiDown = false;
  const pending = new Map();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);

    if (message.method === 'Fetch.requestPaused' && simulateApiDown) {
      send('Fetch.failRequest', {
        requestId: message.params.requestId,
        errorReason: 'Failed',
      }).catch(() => {});
      return;
    }

    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  };

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text ?? 'Lỗi evaluate');
    }
    return result.result.value;
  };

  const goto = async (path) => {
    await send('Page.navigate', { url: `${BASE}${path}` });
    await sleep(2500);
  };

  await send('Runtime.enable');
  await send('Page.enable');

  console.log('\nPenStore UI smoke test\n');

  /* 1. Render dữ liệu thật */
  await goto('/products');
  const productText = await evaluate('document.body.innerText');
  check('trang danh sách render sản phẩm từ D1', productText.includes('Bút gel Uni-ball Signo 0.5'));
  check('có nút thêm vào giỏ thật', productText.includes('Thêm'));
  await send('Page.reload');
  await sleep(2500);
  const reloadedProductText = await evaluate('document.body.innerText');
  check('tải lại trang vẫn lấy dữ liệu từ API', reloadedProductText.includes('Bút gel Uni-ball Signo 0.5'));

  /* 2. Đăng nhập */
  await goto('/login');
  await evaluate(setNativeValue('main form input', 0, vars.CUSTOMER_EMAIL));
  await evaluate(setNativeValue('main form input', 1, vars.CUSTOMER_PASSWORD));
  await evaluate("document.querySelector('main form').requestSubmit()");
  await sleep(3000);
  const afterLogin = await evaluate('location.pathname');
  check('đăng nhập chuyển tới /account', afterLogin === '/account', `path=${afterLogin}`);
  const accountText = await evaluate('document.body.innerText');
  check(
    'hiện thông tin tài khoản thật',
    accountText.includes('Khách mẫu') || accountText.includes('khach@penstore.local'),
    accountText.slice(0, 200).replace(/\n/g, ' '),
  );

  /* Reload: session cookie vẫn còn, không dùng localStorage */
  await send('Page.reload');
  await sleep(3000);
  const afterReloadPath = await evaluate('location.pathname');
  const afterReloadText = await evaluate('document.body.innerText');
  check(
    'tải lại trang vẫn giữ đăng nhập',
    afterReloadPath === '/account' && afterReloadText.includes('Tài khoản của tôi'),
    `path=${afterReloadPath}`,
  );

  /* Customer không vào được /admin */
  await goto('/admin');
  const guardedPath = await evaluate('location.pathname');
  check('customer bị chặn khỏi /admin', guardedPath === '/', `path=${guardedPath}`);

  /* 3. Thêm vào giỏ */
  await goto('/products/but-gel-uni-ball-signo-05');
  await evaluate(
    `[...document.querySelectorAll('button')].find(b => b.textContent.includes('Thêm vào giỏ hàng'))?.click()`,
  );
  await sleep(2000);
  await goto('/cart');
  const cartText = await evaluate('document.body.innerText');
  check('giỏ hàng chứa sản phẩm đã thêm', cartText.includes('Bút gel Uni-ball Signo 0.5'));
  check('giỏ hàng tính tổng tiền', cartText.includes('22.000'));

  /* 4. Tăng số lượng */
  await evaluate(
    `[...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Tăng số lượng')?.click()`,
  );
  await sleep(1500);
  const cartText2 = await evaluate('document.body.innerText');
  check('tăng số lượng cập nhật tạm tính', cartText2.includes('44.000'));

  /* 5. Đặt hàng COD */
  await goto('/checkout');
  await evaluate(setNativeValue('main form input', 1, '0912345678'));
  await evaluate(setNativeValue('main form textarea', 0, '12 Nguyễn Du, TP. Thái Nguyên'));
  await evaluate("document.querySelector('main form').requestSubmit()");
  await sleep(3500);
  const successPath = await evaluate('location.pathname');
  check('đặt hàng chuyển tới trang kết quả', successPath.startsWith('/checkout/success/'), `path=${successPath}`);
  const successText = await evaluate('document.body.innerText');
  check('trang kết quả hiện trạng thái đơn', successText.includes('Đặt hàng thành công'));
  await send('Page.reload');
  await sleep(2500);
  const reloadedSuccessText = await evaluate('document.body.innerText');
  check('tải lại trang kết quả vẫn thấy đơn thật', reloadedSuccessText.includes('Đặt hàng thành công'));

  /* 6. Admin */
  await goto('/login');
  await evaluate(setNativeValue('main form input', 0, vars.ADMIN_EMAIL));
  await evaluate(setNativeValue('main form input', 1, vars.ADMIN_PASSWORD));
  await evaluate("document.querySelector('main form').requestSubmit()");
  await sleep(3000);
  const adminPath = await evaluate('location.pathname');
  check('admin đăng nhập xong tới /admin', adminPath === '/admin', `path=${adminPath}`);
  const dashboardText = await evaluate('document.body.innerText');
  check('dashboard hiển thị thống kê thật', dashboardText.includes('Tổng đơn hàng') && dashboardText.includes('Sản phẩm'));

  await goto('/admin/products');
  const adminProductsText = await evaluate('document.body.innerText');
  check('admin sees sản phẩm thật', adminProductsText.includes('Bút bi Thiên Long TL-026'));

  await goto('/admin/orders');
  const adminOrdersText = await evaluate('document.body.innerText');
  check('admin có bộ lọc trạng thái đơn', adminOrdersText.includes('Chờ xác nhận'));

  /* Upload ảnh lên R2 qua giao diện admin */
  const productsResponse = await fetch('http://localhost:8787/api/v1/products?limit=1');
  const productsPayload = await productsResponse.json();
  const uploadProductId = productsPayload.data.items[0].id;
  const pngPath = join(tmpdir(), 'penstore-ui-upload.png');
  writeFileSync(
    pngPath,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
  );
  await goto(`/admin/products/${uploadProductId}/edit`);
  const doc = await send('DOM.getDocument');
  const fileNode = await send('DOM.querySelector', {
    nodeId: doc.root.nodeId,
    selector: 'input[type=file]',
  });
  await send('DOM.setFileInputFiles', { nodeId: fileNode.nodeId, files: [pngPath] });
  await sleep(3500);
  const uploadedImage = await evaluate(
    `[...document.querySelectorAll('img')].some(img => img.src.includes('/images/products/'))`,
  );
  check('upload ảnh lên R2 qua UI', uploadedImage);

  /* API không hoạt động → error state + nút thử lại (chặn request bằng CDP) */
  await goto('/search?q=online');
  simulateApiDown = true;
  await send('Fetch.enable', {
    patterns: [{ urlPattern: '*localhost:8787*', requestStage: 'Request' }],
  });
  await evaluate(
    `history.pushState({}, '', '/search?q=offline-test'); window.dispatchEvent(new PopStateEvent('popstate'))`,
  );
  await sleep(8000);
  const offlineText = await evaluate('document.body.innerText');
  const hasErrorText = offlineText.includes('Không thể tải dữ liệu');
  const hasRetryButton = offlineText.includes('Thử lại');
  check(
    'API không hoạt động → error state + nút thử lại',
    hasErrorText && hasRetryButton,
    `error=${hasErrorText} retry=${hasRetryButton} len=${offlineText.length} | ...${offlineText.slice(-300).replace(/\n/g, ' ')}`,
  );
  await send('Fetch.disable');
  simulateApiDown = false;
  await evaluate(
    `[...document.querySelectorAll('button')].find(b => b.textContent.includes('Thử lại'))?.click()`,
  );
  await sleep(2500);
  const recoveredText = await evaluate('document.body.innerText');
  check('bấm thử lại khi API online', recoveredText.includes('Tìm thấy'));

  /* 7. Responsive (mobile 390px) */
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await goto('/products');
  const overflow = await evaluate(
    '({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })',
  );
  check(
    'không tràn ngang trên mobile',
    overflow.scrollWidth <= overflow.innerWidth + 2,
    `${overflow.scrollWidth} > ${overflow.innerWidth}`,
  );
  const mobileMenuVisible = await evaluate(
    `!![...document.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === 'Mở menu' && b.offsetParent !== null)`,
  );
  check('nút menu mobile hiển thị', mobileMenuVisible);
  await send('Emulation.clearDeviceMetricsOverride');

  ws.close();
  console.log(`\nKết quả: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    child.kill('SIGKILL');
  });
