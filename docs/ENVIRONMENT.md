# PenStore — Cấu hình môi trường (cập nhật Giai đoạn 3)

Tài liệu mô tả cách cấu hình frontend, backend và các binding Cloudflare cho công việc local. **Không resource Cloudflare nào được tạo** và `wrangler.jsonc` không chứa ID giả.

---

## 1. Các file cấu hình

| File | Vai trò | Được commit? |
|---|---|---|
| `.env.example` (root) | Tổng hợp các biến mẫu | ✅ |
| `frontend/.env.example` | Mẫu biến môi trường frontend | ✅ |
| `frontend/.env.local` | Giá trị frontend dùng khi chạy local | ❌ (gitignore) |
| `backend/.dev.vars.example` | Mẫu secret/secret-like cho Wrangler local | ✅ |
| `backend/.dev.vars` | Secret local (`JWT_SECRET`) + credentials seed | ❌ (gitignore) |
| `backend/wrangler.jsonc` | Cấu hình Worker + bindings | ✅ (không có ID thật) |

Lệnh sao chép:

```powershell
Copy-Item .env.example apps\web\.env.local
Copy-Item apps\api\.dev.vars.example apps\api\.dev.vars
```

## 2. Biến môi trường

### Frontend (`frontend/.env.local`) — không phải secret

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8787/api/v1` | Base URL của API. Vite **nhúng giá trị này vào bundle**, nên tuyệt đối không put secret vào đây. |
| `VITE_IMAGE_BASE_URL` | `http://localhost:8787/images` | Prefix để tạo URL ảnh từ `image_key` (dùng ở Giai đoạn 3). |

> Đổi `.env.local` thì phải khởi động lại `npm run dev:web`.

### Backend (`backend/.dev.vars`) — secret

| Biến | Cách đặt | Ghi chú |
|---|---|---|
| `JWT_SECRET` | `wrangler dev` đọc từ `.dev.vars`; production dùng `wrangler secret put JWT_SECRET` | Bắt buộc phải có **trước khi khởi động `wrangler dev`**, nếu không ký JWT sẽ trả 500. Không commit. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CUSTOMER_EMAIL`, `CUSTOMER_PASSWORD` | Khai báo trong `.dev.vars` | Chỉ dùng bởi `database/seed/seed.ts` để tạo tài khoản mẫu. Đổi trước khi seed. |

### Backend (`backend/wrangler.jsonc` `vars`) — không phải secret

| Biến | Giá trị local | Ý nghĩa |
|---|---|---|
| `ALLOWED_ORIGIN` | `http://localhost:5173,http://localhost:5174` | Danh sách origin được phép gọi API kèm cookie (phân cách bằng dấu phẩy). Production sẽ thay bằng domain Pages thật. |
| `IMAGE_BASE_URL` | `http://localhost:8787/images` | Prefix để tạo URL ảnh R2 trong response API. Production thay bằng custom domain của bucket. |

> Ở local, Worker có thêm route `GET /images/*` đọc object thật từ R2 (chỉ nhận key `products/...`) để ảnh hiển thị được mà không cần custom domain. Production dùng custom domain của bucket, route này chỉ là tiện ích dev.

### Cổng frontend

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PENSTORE_WEB_PORT` | `5173` | Biến **Node** (không phải `VITE_`), đọc trong `vite.config.ts`. Đặt khi cổng 5173 đang bị tiến trình khác dùng. |

Ví dụ trên PowerShell:

```powershell
$env:PENSTORE_WEB_PORT = '5174'; npm run dev:web
```

## 3. Bindings Cloudflare

| Binding | Loại | Local (`wrangler dev`) | Remote (sau này) |
|---|---|---|---|
| `D1_DATABASE` | D1 database | Miniflare tạo DB local theo `database_name` (`penstore-db`) | Cần `database_id` thật từ `wrangler d1 create` |
| `KV_CACHE` | Workers KV namespace | Miniflare tạo namespace local | Cần `id` thật từ `wrangler kv namespace create` |
| `R2_BUCKET` | R2 bucket | Miniflare tạo bucket local theo `bucket_name` (`penstore-images`) | Cần bucket thật từ `wrangler r2 bucket create` |

Cả 3 binding được truy cập qua `c.env` trong Hono (xem `backend/src/env.ts`). Không dùng HTTP SDK hay connection string.

### Kiểm tra binding

```bash
curl http://localhost:8787/api/v1/health
```

Response mong đợi (tất cả `true`):

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "services": { "d1": true, "kv": true, "r2": true },
    "checkedAt": 1764489600000
  }
}
```

## 4. Khác biệt so với tài liệu thiết kế Giai đoạn 1

Tài liệu `PROJECT_DESIGN.md` đã được phê duyệt và **không bị chỉnh sửa**. Giai đoạn 2 áp dụng các điều chỉnh sau theo yêu cầu người dùng:

| Hạng mục | Giai đoạn 1 | Giai đoạn 2 (hiện tại) |
|---|---|---|
| Tên binding D1 | `DB` | `D1_DATABASE` |
| Tên binding KV | `CACHE` | `KV_CACHE` |
| Tên binding R2 | `BUCKET` | `R2_BUCKET` |
| File cấu hình | `wrangler.toml` | `wrangler.jsonc` |
| `compatibility_date` | `2026-11-30` | `2026-11-27` (Wrangler 4.169.x từ chối ngày tương lai so với workerd đi kèm) |
| Cổng dev frontend | cố định `5173` | `PENSTORE_WEB_PORT`, mặc định `5173` |

Tên binding mới được dùng thống nhất trong `wrangler.jsonc`, `src/env.ts` và mọi code ở các giai đoạn sau. Các khái niệm kiến trúc, schema, API contract và cấu trúc thư mục trong thiết kế vẫn giữ nguyên.

## 5. Resource thật (đã triển khai ở Giai đoạn 7)

Các lệnh dưới đây là tham khảo; **đã được thực thi** và ghi lại đầy đủ trong `docs/DEPLOYMENT.md`.

Production dùng `env.production` trong `backend/wrangler.jsonc` (ID thật, không phải secret); local vẫn dùng cấu hình top-level không có ID.

```bash
# 1. Đăng nhập
npx wrangler login

# 2. Tạo resource thật
npx wrangler d1 create penstore-db
npx wrangler kv namespace create PENSTORE_CACHE
npx wrangler r2 bucket create penstore-images

# 3. Điền database_id / id nhận được vào backend/wrangler.jsonc
#    (bổ sung "database_id" và "id" trong từng mục binding)

# 4. Secret production
npx wrangler secret put JWT_SECRET

# 5. Migration (local đã áp ở Giai đoạn 3; remote chỉ khi được phép)
npm run db:migrate:local -w @penstore/api
npx wrangler d1 migrations apply D1_DATABASE --remote
npm run deploy -w @penstore/api
```

Nguyên tắc:

- Local / preview / production dùng **ba bộ resource riêng**.
- Không commit account ID, resource ID hay secret thật vào git.
- Không chạy lệnh có `--remote` khi đang làm việc local.

## 6. Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân | Cách sửa |
|---|---|---|
| `wrangler dev` báo thiếu `database_id` / `id` | Wrangler bản cũ yêu cầu ID ngay cả ở local | Cập nhật Wrangler (`npm install`), hoặc thêm ID tạm **chỉ trong file local bị ignore** — không commit |
| Đăng ký/đăng nhập trả `500`, log báo HMAC key length = 0 | Có tiến trình `wrangler dev` cũ chạy trước khi `.dev.vars` tồn tại, vẫn chiếm cổng 8787 | Dừng **mọi** tiến trình `wrangler dev`/`workerd` rồi chạy lại `npm run dev:api` sau khi đã copy `.dev.vars` |
| `npm run db:seed:local` báo thiếu biến | Chưa có `.dev.vars` hoặc thiếu `ADMIN_*` / `CUSTOMER_*` | Copy `.dev.vars.example` → `.dev.vars`, điền giá trị, chạy lại |
| Vite báo `Port 5173 is already in use` | Tiến trình khác đang dùng cổng này | Đặt `PENSTORE_WEB_PORT=5174` rồi chạy lại; không dừng tiến trình lạ |
| Trang web báo "Chưa kết nối được API" | Chưa chạy `npm run dev:api`, hoặc `VITE_API_URL` sai | Chạy API, kiểm tra `frontend/.env.local`, restart Vite |
| Health trả `503` | Một binding chưa sẵn sàng | Xem log `wrangler dev`; đảm bảo chạy từ thư mục `backend` qua script root |
| Lỗi CORS trên trình duyệt | `ALLOWED_ORIGIN` không khớp `http://localhost:5173` | Kiểm tra `vars.ALLOWED_ORIGIN` trong `wrangler.jsonc` |
| TypeScript lỗi khi import `@penstore/shared` | Chưa cài dependencies hoặc workspace chưa link | Chạy lại `npm install` từ thư mục gốc |
