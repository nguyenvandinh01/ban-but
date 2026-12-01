/**
 * Sinh file SQL seed cho D1 local.
 * Chạy: npm run db:seed:local -w @penstore/api
 *
 * Thông tin admin/khách lấy từ backend/.dev.vars (hoặc process.env).
 * Không secret nào được hardcode trong file này.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

type EnvMap = Record<string, string>;

function readDevVars(): EnvMap {
  const result: EnvMap = {};
  let content = '';
  try {
    content = readFileSync(resolve(process.cwd(), '.dev.vars'), 'utf8');
  } catch {
    content = '';
  }

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index < 0) continue;
    result[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
  }
  return result;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function hashPassword(password: string): Promise<string> {
  const iterations = 100_000; // giới hạn PBKDF2 của Cloudflare Workers
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  );
  return `pbkdf2$${iterations}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}

async function main() {
  const devVars = readDevVars();
  const envValue = (name: string) => process.env[name] ?? devVars[name] ?? '';

  const required = ['ADMIN_EMAIL', 'ADMIN_PASSWORD', 'CUSTOMER_EMAIL', 'CUSTOMER_PASSWORD'];
  const missing = required.filter((name) => !envValue(name));
  if (missing.length) {
    throw new Error(
      `Thiếu biến seed: ${missing.join(', ')}. Hãy khai báo trong backend/.dev.vars ` +
        '(xem .dev.vars.example) hoặc đặt biến môi trường.',
    );
  }

  const escape = (value: string) => value.replace(/'/g, "''");
  const now = Date.now();
  const statements: string[] = [];

  const adminHash = await hashPassword(envValue('ADMIN_PASSWORD'));
  const customerHash = await hashPassword(envValue('CUSTOMER_PASSWORD'));

  statements.push(
    `INSERT OR IGNORE INTO users (id,email,password_hash,full_name,phone,role,is_locked,created_at,updated_at) VALUES ` +
      `('seed_admin_0001','${escape(envValue('ADMIN_EMAIL').toLowerCase())}','${adminHash}','Quản trị viên',NULL,'admin',0,${now},${now});`,
    `INSERT OR IGNORE INTO users (id,email,password_hash,full_name,phone,role,is_locked,created_at,updated_at) VALUES ` +
      `('seed_customer_0001','${escape(envValue('CUSTOMER_EMAIL').toLowerCase())}','${customerHash}','Khách mẫu','0912345678','customer',0,${now},${now});`,
  );

  const categories = [
    ['seed_cat_01', 'Bút bi', 'but-bi'],
    ['seed_cat_02', 'Bút gel', 'but-gel'],
    ['seed_cat_03', 'Bút dạ', 'but-da'],
    ['seed_cat_04', 'Bút máy', 'but-may'],
    ['seed_cat_05', 'Bộ sưu tập', 'bo-suu-tap'],
    ['seed_cat_06', 'Phụ kiện', 'phu-kien'],
  ] as const;

  for (const [id, name, slug] of categories) {
    statements.push(
      `INSERT OR IGNORE INTO categories (id,name,slug,description,created_at) VALUES ` +
        `('${id}','${name}','${slug}','Danh mục ${name.toLowerCase()}',${now});`,
    );
  }

  const products = [
    ['seed_prod_01', 'seed_cat_01', 'Bút bi Thiên Long TL-026', 'but-bi-thien-long-tl-026', 8000, 120],
    ['seed_prod_02', 'seed_cat_01', 'Bút bi Pilot Super Grip', 'but-bi-pilot-super-grip', 12000, 80],
    ['seed_prod_03', 'seed_cat_02', 'Bút gel Uni-ball Signo 0.5', 'but-gel-uni-ball-signo-05', 22000, 60],
    ['seed_prod_04', 'seed_cat_02', 'Bút gel Sakura Gelly Roll', 'but-gel-sakura-gelly-roll', 19000, 45],
    ['seed_prod_05', 'seed_cat_02', 'Bút gel M&G xanh dương', 'but-gel-mg-xanh-duong', 15000, 70],
    ['seed_prod_06', 'seed_cat_03', 'Bút dạ Stabilo Boss đỏ', 'but-da-stabilo-boss-do', 32000, 30],
    ['seed_prod_07', 'seed_cat_03', 'Bút dạ fluorescent vàng', 'but-da-fluorescent-vang', 25000, 40],
    ['seed_prod_08', 'seed_cat_04', 'Bút máy Parker Jotter', 'but-may-parker-jotter', 450000, 12],
    ['seed_prod_09', 'seed_cat_04', 'Bút máy Lamy Safari đen', 'but-may-lamy-safari-den', 720000, 8],
    ['seed_prod_10', 'seed_cat_05', 'Bộ sưu tập bút cổ điển', 'bo-suu-tap-but-co-dien', 250000, 15],
    ['seed_prod_11', 'seed_cat_06', 'Ruột bút gel dự phòng 10 cái', 'ruot-but-gel-du-phong-10', 35000, 100],
    ['seed_prod_12', 'seed_cat_06', 'Hộp đựng bút da PU', 'hop-dung-but-da-pu', 90000, 25],
  ] as const;

  for (const [id, categoryId, name, slug, price, stock] of products) {
    statements.push(
      `INSERT OR IGNORE INTO products (id,category_id,name,slug,description,price,stock_quantity,image_key,is_active,created_at,updated_at) VALUES ` +
        `('${id}','${categoryId}','${escape(name)}','${slug}','${escape(name)} — sản phẩm mẫu PenStore',${price},${stock},NULL,1,${now},${now});`,
    );
  }

  const outputPath = resolve(process.cwd(), '../database/seed/.generated.sql');
  writeFileSync(outputPath, statements.join('\n'), 'utf8');
  console.log(`Đã sinh ${statements.length} câu INSERT → ${outputPath}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
