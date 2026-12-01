# PenStore

Website bán bút trực tuyến — **Full-stack hoàn chỉnh, đã triển khai Cloudflare (Giai đoạn 1–7)**.

- **Frontend:** React 19 + Vite 8 + TypeScript + React Router 7 + TanStack Query 5 + Zustand 5 + Tailwind CSS 4 → Cloudflare Pages
- **Backend:** Hono 4 + TypeScript + Drizzle ORM + Zod → Cloudflare Worker
- **Hạ tầng Cloudflare:** D1 (database), Workers KV (cache/rate-limit), R2 (ảnh)

> Thiết kế: [`docs/PROJECT_DESIGN.md`](docs/PROJECT_DESIGN.md) · Môi trường: [`docs/ENVIRONMENT.md`](docs/ENVIRONMENT.md) · API: [`docs/API.md`](docs/API.md) · Database: [`docs/DATABASE.md`](docs/DATABASE.md) · Frontend: [`docs/FRONTEND.md`](docs/FRONTEND.md) · Tích hợp: [`docs/INTEGRATION.md`](docs/INTEGRATION.md) · Kiểm thử: [`docs/TESTING.md`](docs/TESTING.md) · Triển khai: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) · Ảnh: [`docs/IMAGE_CREDITS.md`](docs/IMAGE_CREDITS.md)

## Trạng thái các giai đoạn

| Giai đoạn | Trạng thái |
|-----------|------------|
| 1 — Phân tích & thiết kế | ✅ Hoàn tất |
| 2 — Khởi tạo dự án & cấu hình môi trường | ✅ Hoàn tất |
| 3 — Backend (DB, Auth, Product, Category, Order, User, Storage, Cache) | ✅ Hoàn tất |
| 4 — Frontend nghiệp vụ (khách + admin) | ✅ Hoàn tất |
| 5 — Tích hợp FE ↔ BE (dữ liệu thật D1/KV/R2) | ✅ Hoàn tất |
| 6 — Kiểm thử & hoàn thiện (QA/Security) | ✅ Hoàn tất |
| 7 — Triển khai Cloudflare (Pages/Workers/D1/KV/R2) | ✅ Hoàn tất |
| Triển khai production | ✅ Đã deploy & kiểm tra thực tế |

## URL production

- Frontend: **https://penstore.pages.dev/**
- Backend: **https://penstore-api-production.zoro9x9x9x.workers.dev/api/v1**

> Lưu ý: Workers giới hạn PBKDF2 ở 100.000 iterations (thiết kế gốc ghi 150.000). Implementation production dùng 100.000. Cookie production dùng `SameSite=None; Secure` để đăng nhập qua `pages.dev` ↔ `workers.dev` không bị đẩy lại `/login`. Chi tiết xem `docs/DEPLOYMENT.md`.

## Yêu cầu

- Node.js **>= 20.19** (đã kiểm tra với Node 26), npm >= 10
- Không cần tài khoản Cloudflare để chạy local (Wrangler dùng Miniflare)

## Cài đặt & khởi tạo dữ liệu

```bash
npm install

# PowerShell
Copy-Item .env.example apps\web\.env.local
Copy-Item apps\api\.dev.vars.example apps\api\.dev.vars

# macOS/Linux
# cp frontend/.env.example frontend/.env.local
# cp backend/.dev.vars.example backend/.dev.vars

npm run db:migrate:local -w @penstore/api
npm run db:seed:local -w @penstore/api
```

> **Quan trọng:** khởi động `wrangler dev` **sau khi** đã có `.dev.vars`. Một tiến trình dev cũ chạy trước khi có file này sẽ không có `JWT_SECRET` và trả `500` khi đăng nhập. Nếu gặp situation đó, dừng toàn bộ tiến trình `wrangler dev` rồi chạy lại.

Tài khoản seed (đổi trong `.dev.vars` trước khi seed): `admin@penstore.local` / `khach@penstore.local`.

## Chạy dự án

```bash
npm run dev            # API :8787 + Web :5173 (song song)

# Hoặc riêng biệt:
npm run dev:api        # http://localhost:8787
npm run dev:web        # http://localhost:5173
```

Nếu cổng 5173 bận: `$env:PENSTORE_WEB_PORT = '5174'; npm run dev:web`.

Kiểm tra nhanh:

```bash
curl http://localhost:8787/api/v1/health
npm run test:smoke -w @penstore/api     # 64 kiểm tra API
node scripts/ui-smoke.mjs               # 22 kiểm tra UI/tích hợp (cần Chrome + Web :5174)
npm run typecheck
npm run build
```

## Scripts (từ thư mục gốc)

| Lệnh | Mô tả |
|---|---|
| `npm run dev` / `dev:api` / `dev:web` | Chạy API + Web / riêng từng app |
| `npm run typecheck` | Kiểm tra TypeScript 3 workspace |
| `npm run build` | Build API (dry-run bundle) + build Web |
| `npm run db:generate -w @penstore/api` | Sinh migration từ Drizzle schema |
| `npm run db:migrate:local -w @penstore/api` | Áp migration vào D1 local |
| `npm run db:seed:local -w @penstore/api` | Sinh + apply dữ liệu mẫu |
| `npm run test:smoke -w @penstore/api` | Chạy 64 kiểm thử API (cần API đang chạy) |
| `node scripts/ui-smoke.mjs` | 22 kiểm thử UI/tích hợp qua Chrome headless (cần API + Web) |
| `node scripts/qa-api.mjs` | 39 kiểm thử QA/Security bổ sung cho API |
| `node scripts/qa-console.mjs` | Kiểm tra console JS + responsive desktop/mobile |
| `node scripts/production-verify.mjs` | 14 kiểm tra API trên production |
| `node scripts/production-browser-check.mjs` | 4 kiểm tra render frontend production |
| `node scripts/production-login-check.mjs` | 6 kiểm tra luồng đăng nhập cross-site production |
| `$env:TARGET='local'; node scripts/add-product-images.mjs` | Tải ảnh Commons → upload R2 → gắn vào 12 sản phẩm (local) |
| `node scripts/add-product-images.mjs` | Tương tự cho production |
| `node scripts/add-hero-image.mjs` | Upload ảnh nền hero lên R2 và ghi URL vào `.env.local` |
| `$env:ONLY='seed_prod_06'; $env:REPLACE='1'; node scripts/add-product-images.mjs` | Thay ảnh 1 sản phẩm cụ thể (xóa ảnh cũ trong R2 trước khi gắn ảnh mới) |
| `npm run cf:types` | Sinh kiểu binding Wrangler |

## Cấu trúc thư mục

```text
ban-but/
├── frontend/       # FRONTEND — React SPA (pages/, components/, hooks/, services/, stores/)
├── backend/        # BACKEND  — Hono Worker (routes/, services/, middleware/, db/, cache/, utils/, schemas.ts)
├── packages/shared/# DTO, enum dùng chung FE ↔ BE
├── database/
│   ├── migrations/ # 0000_*.sql + meta/
│   └── seed/       # seed.ts, .generated.sql (gitignored), images/
├── docs/           # PROJECT_DESIGN, ENVIRONMENT, API, DATABASE, FRONTEND, INTEGRATION, TESTING, DEPLOYMENT
├── scripts/        # smoke-test, ui-smoke, qa-*, production-* checks
├── penstore.code-workspace  # mở trong VS Code để thấy FRONTEND/BACKEND tách riêng
└── package.json    # npm workspaces: frontend, backend, packages/*
```

> Đã đổi tên từ `apps/web` → `frontend` và `apps/api` → `backend`. `docs/PROJECT_DESIGN.md` giữ nguyên nội dung gốc (đã phê duyệt) nên vẫn nhắc tên cũ; các file cấu hình/script/docs còn lại đã cập nhật. Mở `penstore.code-workspace` để Explorer hiển thị rõ ràng.

## Tính năng backend đã xây dựng

- **Auth:** register/login/logout/me, PBKDF2 (Web Crypto), JWT cookie, rate-limit KV, RBAC customer/admin, khóa tài khoản.
- **Product:** CRUD, tìm kiếm, lọc category/khoảng giá, 4 kiểu sort, phân trang, cập nhật tồn, xóa mềm.
- **Category:** CRUD + public list/detail kèm `productCount`.
- **Order:** đặt hàng COD với D1 batch nguyên tử (trừ tồn + xóa giỏ + ghi idempotency), lịch sử, chi tiết, state machine, hủy + hoàn tồn.
- **User:** profile, danh sách/sửa user cho admin, lock/unlock.
- **Storage:** upload/xóa ảnh R2, validate MIME & 2MB, lưu `image_key` trong D1.
- **Cache:** KV cache-aside + version key, invalidate khi dữ liệu đổi; không cache đơn/tồn.

## Tính năng frontend đã xây dựng

- **Khách:** trang chủ, danh sách & chi tiết sản phẩm, tìm kiếm, lọc/sort/phân trang, giỏ hàng, checkout COD + trang kết quả, đăng nhập/đăng ký, tài khoản, lịch sử & chi tiết đơn.
- **Admin:** dashboard, CRUD sản phẩm (upload/xóa ảnh, chỉnh tồn), CRUD danh mục, quản lý đơn (đổi trạng thái/hoàn tồn), quản lý người dùng (quyền, khóa/mở khóa).
- **UI/UX:** responsive, loading/empty/error state, toast, modal xác nhận, validate form, không có nút trang trí.
- Chi tiết: [`docs/FRONTEND.md`](docs/FRONTEND.md).

## Lưu ý

- Chưa triển khai production; `wrangler.jsonc` không chứa account/resource ID giả.
- Secret chỉ nằm trong `.dev.vars` (gitignored) hoặc Wrangler Secrets.
- Tên binding `D1_DATABASE` / `KV_CACHE` / `R2_BUCKET` theo yêu cầu Giai đoạn 2 (thiết kế Giai đoạn 1 dùng `DB`/`CACHE`/`BUCKET`, giữ nguyên không ghi đè).
- `compatibility_date = 2026-11-27` (khớp workerd đi kèm Wrangler 4.169.x).
