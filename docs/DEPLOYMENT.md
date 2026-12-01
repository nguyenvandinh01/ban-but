# PenStore — Hướng dẫn Triển khai Cloudflare (Giai đoạn 7)

Tài liệu ghi lại **các thao tác đã thực hiện** và cách lặp lại. Triển khai dùng Wrangler CLI; **không mua domain, không đổi DNS** — dùng URL `workers.dev` và `pages.dev` mặc định.

> **Cập nhật cấu trúc:** `apps/web` đã đổi thành `frontend`, `apps/api` đã đổi thành `backend`. Các lệnh dưới đây dùng tên mới. `docs/PROJECT_DESIGN.md` (đã duyệt) vẫn ghi tên cũ nhưng không ảnh hưởng vận hành. Tên workspace npm vẫn là `@penstore/web` / `@penstore/api` nên script `npm run ... -w` không đổi.

---

## 1. Kiến trúc & URL thực tế

| Thành phần | Tài nguyên | URL / ID |
|------------|-----------|----------|
| Frontend | Cloudflare Pages project `penstore` | **https://penstore.pages.dev/** (deployment: `https://51fe4375.penstore.pages.dev`) |
| Backend | Worker `penstore-api-production` | **https://penstore-api-production.zoro9x9x9x.workers.dev** |
| API base | `/api/v1` | `https://penstore-api-production.zoro9x9x9x.workers.dev/api/v1` |
| Ảnh | same Worker route `/images/*` | `https://penstore-api-production.zoro9x9x9x.workers.dev/images/products/<key>` |
| D1 | `penstore-db` | `7f069be2-2642-4283-9ac9-e7daa358ace5` (region APAC) |
| KV | `PENSTORE_CACHE` | `a034303e07e441ec87a675bebe5e937d` |
| R2 | `penstore-images` | bucket name `penstore-images` |

Account Cloudflare: `e559dcbb16c67f823b57c3d3caa6ab0e` (đăng nhập bằng OAuth qua `npx wrangler login`).

---

## 2. Chuẩn bị

```bash
# Kiểm tra đăng nhập / tài khoản / scopes
npx wrangler whoami
```

Token hiện có scopes: `workers (write)`, `d1 (write)`, `pages (write)`, `workers_kv (write)`, `account (read)`. Wrangler cảnh báo thiếu một số scope mới (`k2.*`, v.v.) nhưng các thao tác D1/KV/R2/Pages/Workers vẫn thực hiện được.

Tạo resource (đã chạy, kết quả ở bảng trên):

```bash
cd backend
npx wrangler d1 create penstore-db
npx wrangler kv namespace create PENSTORE_CACHE
npx wrangler r2 bucket create penstore-images

cd ../web
npx wrangler pages project create penstore --production-branch main --force
```

> Wrangler 4.169 tự động delegating Pages sang nền tảng mới và báo lỗi. Thông báo của chính Wrangler yêu cầu `--force` **cho lần tạo project đầu tiên**. Các lần deploy sau **không dùng `--force`**.

---

## 3. Cấu hình bindings & biến môi trường

`backend/wrangler.jsonc` có:

- Top-level: cấu hình **local/Miniflare**, không chứa resource ID thật.
- `env.production`: resource ID thật + vars:
  - `ALLOWED_ORIGIN = https://penstore.pages.dev,https://51fe4375.penstore.pages.dev`
  - `IMAGE_BASE_URL = https://penstore-api-production.zoro9x9x9x.workers.dev/images`

> **Lưu ý quan trọng:** Wrangler **không kế thừa `vars`** từ top-level sang `env.*`. Mọi biến production phải nằm trong `env.production.vars`. Ban đầu `IMAGE_BASE_URL` được deploy tạm để lấy URL Worker, sau đó cập nhật sang URL thật và deploy lại trước khi kiểm tra ảnh.

Secret (không lưu file, không in ra log):

```bash
node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64url'))" \
  | npx wrangler secret put JWT_SECRET --env production
```

Credentials seed production được tạo ngẫu nhiên và lưu trong **`backend/.production-seed.env`** (đã gitignore). Không commit file này. Nếu muốn đổi mật khẩu admin/khách, hãy đổi trong file này, sinh lại hash và UPDATE `users.password_hash` như phần khắc phục sự cố bên dưới.

---

## 4. Database

```bash
cd backend
npx wrangler d1 migrations apply D1_DATABASE --env production --remote
```

Kết quả: migration `0000_classy_jamie_braddock.sql` áp dụng thành công (24 lệnh DDL, 9 bảng).

Seed production (D1 mới tạo, **không ghi đè dữ liệu có sẵn** — seed dùng `INSERT OR IGNORE`):

```powershell
foreach ($line in Get-Content 'backend/.production-seed.env') {
  $i = $line.IndexOf('=')
  [Environment]::SetEnvironmentVariable($line.Substring(0,$i), $line.Substring($i+1))
}
npm run db:seed:generate -w @penstore/api
npx wrangler d1 execute D1_DATABASE --env production --remote --file ../database/seed/.generated.sql
```

Sau seed, thêm ảnh sản phẩm (tải từ Wikimedia Commons → R2 → gắn vào D1):

```bash
node scripts/add-product-images.mjs        # production
# local: $env:TARGET='local'; node scripts/add-product-images.mjs
```

Nguồn ảnh/giấy phép: `docs/IMAGE_CREDITS.md`.

Ảnh nền hero trang chủ:

```bash
node scripts/add-hero-image.mjs        # upload ảnh lên R2, ghi URL vào backend/.hero-image.env
# Khi build frontend production, truyền thêm:
#   VITE_HERO_IMAGE_URL=<url từ file trên>
#   VITE_API_URL=https://penstore-api-production.zoro9x9x9x.workers.dev/api/v1
#   VITE_IMAGE_BASE_URL=https://penstore-api-production.zoro9x9x9x.workers.dev/images
```

Biến `VITE_HERO_IMAGE_URL` được Vite nhúng lúc build; nếu để trống, hero vẫn dùng gradient.

Kiểm tra thực tế:

```bash
npx wrangler d1 execute D1_DATABASE --env production --remote \
  --command "SELECT COUNT(*) FROM users; SELECT COUNT(*) FROM categories; SELECT COUNT(*) FROM products; SELECT COUNT(*) FROM orders;"
```

Kết quả: **2 users / 6 categories / 12 products / 1 order** (đơn thử nghiệm, xem mục 7). Dung lượng ~0,16 MB.

---

## 5. Deploy backend & frontend

```bash
# Backend
cd backend
npx wrangler deploy --env production
# → https://penstore-api-production.zoro9x9x9x.workers.dev

# Frontend (build với API URL production)
cd frontend
$env:VITE_API_URL='https://penstore-api-production.zoro9x9x9x.workers.dev/api/v1'
$env:VITE_IMAGE_BASE_URL='https://penstore-api-production.zoro9x9x9x.workers.dev/images'
npm run build:web
npx wrangler pages deploy dist --project-name penstore --branch main --commit-dirty=true
# → https://51fe4375.penstore.pages.dev  (alias: https://penstore.pages.dev)
```

`--commit-dirty=true` chỉ để deploy với working tree có thay đổi local; không đẩy code lên git.

---

## 6. Sai lệch phát hiện khi deploy & cách khắc phục

| Vấn đề | Nguyên nhân | Cách sửa |
|--------|-------------|----------|
| `POST /auth/register` và `/auth/login` trả **500** trên production | **Cloudflare Workers Web Crypto chỉ hỗ trợ PBKDF2 ≤ 100.000 iterations**; code dùng 150.000. Local Miniflare cho phép 150.000 nên không phát hiện ở Giai đoạn 1–6. Log: `NotSupportedError: Pbkdf2 failed: iteration counts above 100000 are not supported`. | Đổi `ITERATIONS` trong `backend/src/utils/password.ts` và `database/seed/seed.ts` xuống **100.000**; cập nhật `docs/API.md`, `docs/DATABASE.md`; sinh lại hash cho 2 user seed với cùng mật khẩu và `UPDATE users SET password_hash=...`; deploy lại Worker. `docs/PROJECT_DESIGN.md` (đã duyệt) giữ nguyên, sai lệch ghi tại đây. |
| **Đăng nhập xong bị đẩy lại `/login` lặp liên tục** | Frontend (`pages.dev`) và API (`workers.dev`) là **hai site khác nhau**. Cookie `SameSite=Lax` không được browser gửi kèm fetch cross-site → `/auth/me` trả 401 → guard chuyển về `/login`. Các test Node trước đó tự gắn `Cookie` nên không phát hiện. | Đổi cookie cho HTTPS thành `SameSite=None; Secure` (local HTTP vẫn `SameSite=Lax`); cập nhật `serializeSessionCookie`, `clearedSessionCookie` và `utils/cookie.ts`; deploy lại Worker. Kiểm tra bằng `scripts/production-login-check.mjs`. |
| Pages `project create` bị delegation failure | Wrangler 4.169 chuyển sang Pages mới | Dùng `--force` **duy nhất ở lần tạo project**. |
| `wrangler tail penstore-api-production --env production` báo Worker không tồn tại | Wrangler nối thêm `-production` vào tên | Dùng `npx wrangler tail --env production` (không truyền tên). |

---

## 7. Kiểm tra sau deploy (thực tế)

Script: `node scripts/production-verify.mjs` — **14/14 đạt**:

- Health trả `d1/kv/r2 = true`.
- Sản phẩm/danh mục đọc từ D1 production (≥12 / ≥6).
- CORS preflight từ `https://penstore.pages.dev` trả đúng `Access-Control-Allow-Origin`.
- Đăng nhập admin & customer production thành công.
- Upload ảnh lên R2, lưu `image_key` vào D1, tải ảnh qua URL production trả `200 image/png`, sau đó xóa ảnh & sản phẩm tạm.
- Đổi giá → chi tiết sản phẩm trả giá mới ngay (KV cache invalidated).
- Thêm giỏ → đặt hàng COD thử nghiệm → đọc đơn từ D1.

Script: `node scripts/production-browser-check.mjs` — **4/4 đạt**: trang chủ/products/search render dữ liệu thật, không có JS console error.

Script: `node scripts/production-login-check.mjs` — **6/6 đạt**: đăng nhập xong ở lại `/account`, reload vẫn giữ session, vào `/cart` không bị đẩy về `/login`, không có JS console error. (Đây là kiểm tra bổ sung sau khi phát hiện lỗi cookie cross-site; credentials đọc từ `backend/.production-seed.env`.)

Đơn thử nghiệm trong D1:

```text
id = 88c52e66-702d-40bd-a4de-2da28452fc4c
status = pending · total_amount = 22000 · recipient = QA Production · order_items = 1
```

KV production có các key `catalog:version`, `categories:all:v*`, `products:list:v*...` với TTL. R2 bucket tồn tại; object test đã được xóa qua API sau khi kiểm tra.

---

## 8. Trạng thái & vận hành

| Hạng mục | Trạng thái |
|-----------|------------|
| Worker | Deployed, version hiện tại `4ef08415-f482-483f-9b2f-de112050ce0e` |
| Pages | Production deployment `51fe4375-333d-4198-a4d6-0bece54ae970` |
| D1 | 9 bảng, migration applied, seed xong |
| KV | Cache hoạt động, invalidate chạy đúng |
| R2 | Bucket tạo xong, upload/fetch/delete verified |
| DNS/domain | **Không thay đổi** |

Lệnh hữu ích:

```bash
npx wrangler tail --env production
npx wrangler deployments list --env production
npx wrangler versions list --env production
npx wrangler rollback <version-id> --env production
npx wrangler d1 execute D1_DATABASE --env production --remote --command "SELECT ...;"
npx wrangler kv key list --binding KV_CACHE --env production --remote
npx wrangler r2 bucket list
```

Khuyến nghị khi làm việc tiếp:

- Không chạy `--remote` từ cấu hình local (không có `env.production`) để tránh ghi nhầm resource.
- Rotate secret định kỳ bằng `wrangler secret put JWT_SECRET --env production`.
- Nếu đổi mật khẩu seed, sinh hash 100k rồi UPDATE `users.password_hash` — không chạy lại seed với `INSERT OR IGNORE` vì sẽ không cập nhật user có sẵn.
- Đơn thử nghiệm ở trạng thái `pending`; có thể hủy qua admin API nếu muốn dọn dẹp.
