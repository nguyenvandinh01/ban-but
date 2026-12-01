# PenStore — Báo cáo Kiểm thử & Đánh giá bảo mật (Giai đoạn 6)

Vai trò: Senior QA Engineer + Security Engineer.  
Nguyên tắc: chỉ ghi nhận những gì **đã thực chạy**; lỗi phát hiện được ghi rõ và sửa trước khi báo cáo.

---

## 1. Phạm vi kiểm thử

| Thành phần | Phạm vi |
|------------|---------|
| Frontend | Điều hướng, render sản phẩm, tìm kiếm/lọc/sort/phân trang, giỏ hàng, checkout, đăng nhập/đăng ký, tài khoản, toàn bộ trang admin, responsive mobile 390px + desktop 1280px, console JS |
| Backend | Toàn bộ REST API, Zod validation, auth/authorization, CRUD, D1 (ràng buộc), upload R2, cache KV, xử lý lỗi |
| Nghiệp vụ | Đơn còn hàng/vượt tồn, hủy + hoàn tồn, đổi trạng thái, guest vs logged-in, gửi lại đơn, giá đổi sau khi thêm giỏ |
| Bảo mật | RBAC, session cookie, input/SQLi, upload file, isolation dữ liệu người dùng, lộ secret, magic-byte |
| Chất lượng | TypeScript, build FE/BE, dependencies, dead code, console, hiệu năng hợp lý |

Môi trường: local Miniflare (D1/KV/R2), API `:8787`, Web `:5174`, Chrome headless qua CDP. Credentials đọc từ `backend/.dev.vars`, không hardcode trong script.

---

## 2. Bộ kiểm thử đã chạy & kết quả thực tế

| Lệnh | Số check | Kết quả |
|------|----------|---------|
| `npm run typecheck` | 3 workspace | ✅ 0 lỗi |
| `npm run build` | API + Web | ✅ API 1.084 KiB / gzip 185,9 KiB · Web JS 388 KiB / gzip 112,8 KiB · CSS 36,8 KiB |
| `npm run test:smoke -w @penstore/api` | 64 | ✅ 64/64 |
| `node scripts/qa-api.mjs` | 39 | ✅ 39/39 |
| `node scripts/ui-smoke.mjs` | 22 | ✅ 22/22 |
| `node scripts/qa-console.mjs` | 4 | ✅ 4/4 (0 JS console error/warning) |
| `wrangler d1 execute` (INSERT vi phạm CHECK) | 1 | ✅ bị từ chối `CHECK constraint failed: products_price_check` |
| `wrangler d1 execute` (INSERT vi phạm FK) | 1 | ✅ bị từ chối `FOREIGN KEY constraint failed` |

**Tổng: 131 kiểm tra tự động, tất cả đạt sau khi sửa lỗi.**

> Browser ghi nhận 10 log HTTP 4xx trong lúc đi route 404 / auth 401 / rate-limit 429 có chủ đích; đây là log mạng của Chrome, **không phải lỗi JS** (`Runtime.consoleAPICalled`/`exceptionThrown` = 0).

---

## 3. Các trường hợp kiểm thử chi tiết

### 3.1 Frontend

| ID | Trường hợp | Kết quả |
|----|------------|---------|
| FE-01 | 17 route (public, customer, admin, 404) điều hướng đúng | ✅ |
| FE-02 | Danh sách/chi tiết sản phẩm render từ D1; reload vẫn lấy API | ✅ |
| FE-03 | Tìm kiếm `q=gel`, lọc category/khoảng giá, sort, phân trang | ✅ |
| FE-04 | Thêm giỏ, tăng số lượng, tổng tiền đúng; reload giữ session | ✅ |
| FE-05 | Checkout COD → trang kết quả; reload vẫn thấy đơn thật | ✅ |
| FE-06 | Đăng nhập/đăng ký; customer bị chặn `/admin`; admin vào được | ✅ |
| FE-07 | Account: thông tin thật, cập nhật profile | ✅ |
| FE-08 | Admin: dashboard, sản phẩm, danh mục, đơn, người dùng | ✅ |
| FE-09 | Upload ảnh qua UI admin; ảnh hiển thị từ R2 (`200 image/png`) | ✅ |
| FE-10 | API down → error state + nút "Thử lại"; retry phục hồi | ✅ |
| FE-11 | Mobile 390px & desktop 1280px không tràn ngang; menu mobile hiển thị | ✅ |
| FE-12 | Không có JS console error/warning trên mọi trang | ✅ |

### 3.2 Backend

| ID | Trường hợp | Kết quả |
|----|------------|---------|
| BE-01 | Health D1/KV/R2; unknown endpoint 404; JSON malformed 400 | ✅ |
| BE-02 | Zod chặn page âm, giá âm, tồn âm, slug chứa SQL payload | ✅ |
| BE-03 | Auth: register/login/logout/me, trùng email 409, sai pass 401, lock 403 | ✅ |
| BE-04 | RBAC: guest 401, customer→admin 403, admin 200 | ✅ |
| BE-05 | CRUD sản phẩm/danh mục; slug trùng 409; danh mục đang dùng 409 | ✅ |
| BE-06 | D1: CHECK price >= 0, FK category_id, UNIQUE slug/email/cart | ✅ |
| BE-07 | R2: upload/gắn/xóa ảnh; chặn MIME giả, >2MB, không phải multipart | ✅ |
| BE-08 | KV: cache danh mục/sản phẩm; tăng `catalog:version` + xóa `product:{id}` sau đổi giá | ✅ |
| BE-09 | Xử lý lỗi tập trung: envelope `{success:false,error}` cho 400/401/403/404/409/429 | ✅ |

### 3.3 Nghiệp vụ

| ID | Trường hợp | Kết quả |
|----|------------|---------|
| BP-01 | Đơn còn hàng: backend tính tổng, trừ tồn, xóa giỏ, snapshot `unit_price` | ✅ |
| BP-02 | Vượt tồn: thêm giỏ → 409, đặt hàng → 409, không ghi đơn | ✅ |
| BP-03 | Hủy đơn pending: hoàn tồn đúng 1 lần; hoàn lại lần 2 → 409 | ✅ |
| BP-04 | State machine: pending→confirmed→shipping→completed; sai luồng 409 | ✅ |
| BP-05 | Guest đặt hàng/xem giỏ → 401 | ✅ |
| BP-06 | User đã đăng nhập đặt hàng thành công | ✅ |
| BP-07 | Gửi lại cùng `Idempotency-Key` → 200, cùng `order.id`, tồn trừ 1 lần | ✅ |
| BP-08 | Giá đổi sau khi thêm giỏ: giỏ dùng giá mới, đơn chốt giá mới (không dùng giá frontend) | ✅ |
| BP-09 | User khác không xem được đơn → 404 | ✅ |

### 3.4 Bảo mật

| ID | Trường hợp | Kết quả |
|----|------------|---------|
| SEC-01 | SQLi trong `q`, slug, email → 200/404/400, không 500, không lộ dữ liệu | ✅ |
| SEC-02 | Cookie `HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`; không Secure trên HTTP local (đúng thiết kế) | ✅ |
| SEC-03 | Không lộ `password_hash`/`pbkdf2$`/`JWT_SECRET` trong response auth và admin users | ✅ |
| SEC-04 | Grep source: không có `localStorage`/`sessionStorage`/`document.cookie` | ✅ |
| SEC-05 | Upload giả MIME (HTML đội lốt PNG) bị chặn bằng magic-byte | ✅ |
| SEC-06 | Brute-force: 5 lần sai → 429 `TOO_MANY_ATTEMPTS` | ✅ |
| SEC-07 | Token user bị khóa → 403 `ACCOUNT_LOCKED`; đăng nhập cũng 403 | ✅ |
| SEC-08 | Admin tự khóa chính mình → 409 `CANNOT_LOCK_SELF` | ✅ |

---

## 4. Lỗi phát hiện & cách khắc phục

| ID | Mức | Lỗi | Cách sửa | Trạng thái |
|----|-----|-----|----------|------------|
| BUG-01 | P1 | `productUpdateSchema = productCreateSchema.partial()` vẫn áp dụng `default` của Zod. Khi admin `PUT` chỉ sửa `price`, `stockQuantity` bị ghi thành `0` và `isActive` thành `true` → đơn bị từ chối `OUT_OF_STOCK`. | Định nghĩa lại schema update **không dùng default** trong `backend/src/schemas.ts`. Thêm regression trong `qa-api.mjs` (đổi giá → giỏ dùng giá mới → đặt hàng thành công). | ✅ Đã sửa, đã test lại |
| BUG-02 | P2 | Upload chỉ tin `file.type` do client khai báo; có thể upload HTML với `Content-Type: image/png`. | Thêm kiểm tra magic byte (PNG/JPEG/WebP) trong `backend/src/utils/image.ts`, `validateImage` thành async. | ✅ Đã sửa, đã test lại |
| BUG-03 | P3 | Admin đổi giá/tồn không invalidate query `cart` của client → giỏ có thể hiển thị giá cũ đến hết `staleTime`. | Thêm `invalidateQueries(['cart'])` trong `useCatalogMutation`. | ✅ Đã sửa |
| QA-01 | Test | Script QA đặt test brute-force ở đầu → key KV `login:fail:127.0.0.1` bị đầy, mọi login sau trả 429. | Dời check brute-force xuống cuối script; xóa key KV giữa các lần chạy. | ✅ |
| QA-02 | Test | Script QA dọn dẹp dùng `PATCH /admin/products/:id` (không tồn tại) nên giá/tồn seed không được khôi phục. | Đổi sang `PUT`. | ✅ |
| QA-03 | Test | Giỏ/tồn còn dư sau UI smoke gây `OUT_OF_STOCK` giả. | QA script xóa giỏ và đặt tồn về 50 trước scenario, khôi phục sau. | ✅ |
| CLEAN-01 | Low | Export/hàm không dùng: `getHealth`, `isApiError`, `isNetworkError`, `useCategory`, web `getCategoryBySlug`, `HealthData`, `OrderListResult`, api `getCategoryById`, `isUserRow`, `upload.service.deleteProductImage`. | Xóa toàn bộ; TypeScript vẫn sạch. | ✅ |

> Không có lỗi nào bị che giấu; các lần chạy thất bại ở trên đều được ghi lại và truy nguyên đến nguyên nhân trước khi sửa.

---

## 5. Hiệu năng & chất lượng

- Bundle: Worker 1.084 KiB (gzip 185,9 KiB); Web JS 388 KiB (gzip 112,8 KiB) — nằm ngưỡng thoải mái cho Workers/Pages.
- Build ~0,4s; typecheck sạch; console JS sạch.
- Cache KV dùng version key nên invalidate không cần liệt kê key; TTL 60s (sản phẩm) / 300s (danh mục).
- `GET /categories` hiện thực hiện 1 query đếm sản phẩm cho mỗi danh mục (N+1). Với 6 danh mục và cache 300s, chi phí không đáng kể; xem thêm trong phần tồn tại.

---

## 6. Vấn đề còn tồn tại / khuyến nghị

| # | Vấn đề | Đánh giá | Khuyến nghị |
|---|--------|----------|-------------|
| 1 | `npm audit`: 4 cảnh báo **moderate**, đều là dependency dev của `drizzle-kit` → `@esbuild-kit` → `esbuild <=0.24.2` (GHSA-67mh-4wv8-2f99). | Không ảnh hưởng runtime Workers/Pages; chỉ liên quan dev server. Cách sửa của npm là hạ `drizzle-kit` xuống `0.18.1` (breaking major, không tương thích schema hiện tại). | Giữ nguyên; cân nhắc nâng cấp khi `drizzle-kit` bỏ `@esbuild-kit`. |
| 2 | `.dev.vars` dùng secret placeholder (`replace-with-a-long-random-secret`, `change-me-*`). | Đúng cho local, nhưng không được phép đưa lên production. | Thay bằng secret ngẫu nhiên và `wrangler secret put JWT_SECRET` trước khi deploy. |
| 3 | JWT stateless 7 ngày: logout xóa cookie nhưng token cũ vẫn hợp lệ nếu bị copy. | Trade-off đã được phê duyệt ở Giai đoạn 1. | Nếu cần revoke ngay: thêm bảng `revoked_tokens` hoặc rút ngắn TTL + refresh token. |
| 4 | Miniflare gán chung `CF-Connecting-IP = 127.0.0.1` cho mọi request local. | Rate-limit login dùng chung một key trong local. | Khi chạy lại `qa-api.mjs`, xóa key `login:fail:127.0.0.1` trước; script đã dời test brute-force xuống cuối. |
| 5 | `GET /categories` N+1 query đếm sản phẩm. | Tác động thấp do cache 300s và 6 danh mục. | Có thể gom bằng `LEFT JOIN ... GROUP BY` nếu số danh mục tăng. |
| 6 | Tìm kiếm dùng `LIKE %q%`; `%`/`_` trong input được hiểu là wildcard. | Không phải SQL injection (Drizzle parameterize), chỉ làm kết quả rộng hơn. | Escape wildcard nếu cần tìm chính xác. |
| 7 | Chưa triển khai production / chưa có Cloudflare resource ID thật. | Đúng phạm vi các giai đoạn 1–6. | Xử lý ở giai đoạn deploy (không thuộc yêu cầu hiện tại). |

---

## 7. Cách chạy lại

```bash
# Terminal 1: API  :8787
npm run dev:api
# Terminal 2: Web  :5174 (nếu 5173 bận)
$env:PENSTORE_WEB_PORT='5174'; npm run dev:web

npm run typecheck
npm run build
npm run test:smoke -w @penstore/api
node scripts/qa-api.mjs
# xóa key rate-limit trước khi chạy UI:
#   npx wrangler kv key delete "login:fail:127.0.0.1" --binding KV_CACHE --local  (từ backend)
node scripts/ui-smoke.mjs
node scripts/qa-console.mjs
```

Dữ liệu local sau kiểm thử đã được reset về trạng thái seed sạch (2 user / 6 danh mục / 12 sản phẩm / 0 đơn).
