# PenStore — Tài liệu Database (Giai đoạn 3)

ORM: **Drizzle ORM** · Database: **Cloudflare D1 (SQLite)** · Schema nguồn chân lý: `backend/src/db/schema.ts`.

---

## 1. Tổng quan

| Bảng | Số cột | Mục đích |
|------|--------|----------|
| `users` | 9 | Tài khoản customer/admin |
| `categories` | 5 | Danh mục bút |
| `products` | 11 | Sản phẩm, giá, tồn, trạng thái |
| `product_images` | 5 | Ảnh sản phẩm (R2 key) |
| `cart_items` | 5 | Giỏ hàng theo user |
| `orders` | 11 | Đơn hàng COD |
| `order_items` | 5 | Chi tiết đơn (snapshot giá) |
| `order_idempotency` | 5 | Chống đặt hàng trùng |

ERD đầy đủ nằm trong `docs/PROJECT_DESIGN.md` §4.3. Các bảng bổ sung so với thiết kế Giai đoạn 1 (đều là additive, không đổi contract):

| Bổ sung | Lý do |
|---------|-------|
| `users.is_locked` | Yêu cầu khóa/mở khóa tài khoản (Giai đoạn 3) |
| `orders.restocked` | Tránh hoàn tồn trùng khi hủy đơn |
| `order_idempotency` | Yêu cầu chống gửi yêu cầu đặt hàng trùng lặp |

---

## 2. Chi tiết bảng

### `users`

| Cột | Kiểu | Ràng buộc |
|-----|------|-----------|
| `id` | text | **PK** |
| `email` | text | NOT NULL, **UNIQUE**, lưu lowercase |
| `password_hash` | text | NOT NULL, `pbkdf2$100000$salt$hash` (Workers giới hạn 100k iterations) |
| `full_name` | text | NOT NULL |
| `phone` | text | NULL |
| `role` | text | NOT NULL DEFAULT `customer`, CHECK in (`customer`,`admin`) |
| `is_locked` | integer | NOT NULL DEFAULT 0, CHECK in (0,1) |
| `created_at` / `updated_at` | integer | NOT NULL, Unix ms |

### `categories`

| Cột | Kiểu | Ràng buộc |
|-----|------|-----------|
| `id` | text | **PK** |
| `name` | text | NOT NULL, **UNIQUE** |
| `slug` | text | NOT NULL, **UNIQUE** |
| `description` | text | NULL |
| `created_at` | integer | NOT NULL |

### `products`

| Cột | Kiểu | Ràng buộc |
|-----|------|-----------|
| `id` | text | **PK** |
| `category_id` | text | **FK** → `categories(id)` ON DELETE RESTRICT |
| `name` | text | NOT NULL |
| `slug` | text | NOT NULL, **UNIQUE** |
| `description` | text | NULL |
| `price` | integer | NOT NULL, CHECK `>= 0` (VNĐ) |
| `stock_quantity` | integer | NOT NULL DEFAULT 0, CHECK `>= 0` |
| `image_key` | text | NULL — R2 key của ảnh chính |
| `is_active` | integer | NOT NULL DEFAULT 1, CHECK in (0,1) |
| `created_at` / `updated_at` | integer | NOT NULL |

Indexes: `products_slug_unique`, `products_category_idx`, `products_active_created_idx`, `products_price_idx`.

### `product_images`

`id` PK · `product_id` **FK** → `products(id)` ON DELETE CASCADE · `image_key` NOT NULL · `sort_order` DEFAULT 0 · `created_at` · **UNIQUE**(`product_id`, `image_key`) · INDEX(`product_id`).

### `cart_items`

`id` PK · `user_id` **FK** → `users(id)` CASCADE · `product_id` **FK** → `products(id)` CASCADE · `quantity` CHECK `> 0` · `created_at` · **UNIQUE**(`user_id`, `product_id`) · INDEX(`user_id`).

### `orders`

| Cột | Kiểu | Ràng buộc |
|-----|------|-----------|
| `id` | text | **PK** |
| `user_id` | text | **FK** → `users(id)` RESTRICT |
| `status` | text | CHECK in (`pending`,`confirmed`,`shipping`,`completed`,`cancelled`), DEFAULT `pending` |
| `recipient_name` / `recipient_phone` / `shipping_address` | text | NOT NULL |
| `note` | text | NULL |
| `total_amount` | integer | NOT NULL, CHECK `>= 0` |
| `restocked` | integer | DEFAULT 0, CHECK in (0,1) |
| `created_at` / `updated_at` | integer | NOT NULL |

Indexes: `orders_user_created_idx`, `orders_status_created_idx`.

### `order_items`

`id` PK · `order_id` **FK** → `orders(id)` CASCADE · `product_id` **FK** → `products(id)` RESTRICT · `quantity` CHECK `> 0` · `unit_price` CHECK `>= 0` (**snapshot giá lúc mua**) · INDEX(`order_id`).

### `order_idempotency`

`id` PK · `key` NOT NULL · `user_id` **FK** → `users(id)` CASCADE · `order_id` **FK** → `orders(id)` CASCADE · `created_at` · **UNIQUE**(`user_id`, `key`).

---

## 3. Migration & Seed

### Cấu hình

- `backend/drizzle.config.ts` → schema `src/db/schema.ts`, output `../database/migrations`, dialect `sqlite`.
- `backend/wrangler.jsonc` → `d1_databases[0].migrations_dir = "../database/migrations"`.

### Lệnh (từ thư mục gốc)

```bash
# Sinh migration mới sau khi đổi schema.ts
npm run db:generate -w @penstore/api

# Áp migration vào D1 local (Miniflare)
npm run db:migrate:local -w @penstore/api

# Sinh + apply seed local
npm run db:seed:local -w @penstore/api

# (Khi được phép deploy) áp lên remote
# npx wrangler d1 migrations apply D1_DATABASE --remote
```

Migration hiện tại: `database/migrations/0000_classy_jamie_braddock.sql` (24 lệnh DDL).

### Seed

`database/seed/seed.ts` sinh `database/seed/.generated.sql` (bị gitignore) gồm:

- 2 user: admin + customer. Password **được hash PBKDF2 cùng thuật toán với runtime**, lấy từ `backend/.dev.vars` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CUSTOMER_EMAIL`, `CUSTOMER_PASSWORD`) — **không hardcode**.
- 6 danh mục (`seed_cat_01..06`) và 12 sản phẩm (`seed_prod_01..12`), dùng `INSERT OR IGNORE` → chạy lại không trùng.

> Nếu quên copy `.dev.vars`, script dừng với thông báo liệt kê biến thiếu. Xem `docs/ENVIRONMENT.md`.

---

## 4. Tính nhất quán dữ liệu

### Đặt hàng (D1 batch nguyên tử)

Một `db.batch([...])` gồm, theo thứ tự:

1. `INSERT orders` (`status = pending`, `total_amount` do backend tính từ D1).
2. `INSERT order_items` (lưu `unit_price` = giá hiện tại).
3. `UPDATE products SET stock_quantity = stock_quantity - qty` cho từng item.
4. `DELETE cart_items WHERE user_id = ?`.
5. `INSERT order_idempotency` (`user_id`, `key`).

Trước batch: backend kiểm tra giỏ không rỗng, sản phẩm `is_active = 1` và `quantity <= stock_quantity`. Nếu vi phạm → `409` mà không ghi gì.

**Chống trùng:** unique index (`user_id`, `key`). Nếu hai request cùng key, một request thắng; request kia dính lỗi unique → service tra lại bản ghi và trả chính đơn cũ (`200`, `replay: true`). Không trừ tồn lần 2.

### Hủy đơn / hoàn tồn

`cancelOrder` (pending/confirmed): batch gồm `UPDATE orders SET status='cancelled', restocked=1` + `UPDATE products SET stock_quantity = stock_quantity + qty`. Cột `restocked` chặn hoàn tồn trùng.

### Không dùng KV cho dữ liệu nhạy

KV **chỉ** cache: danh mục, danh sách sản phẩm, chi tiết sản phẩm, bộ đếm đăng nhập. Đơn hàng và tồn kho luôn đọc/ghi trực tiếp D1.

---

## 5. Cache (Workers KV)

| Key | TTL | Nội dung |
|-----|-----|----------|
| `catalog:version` | — | Số phiên bản catalog, tăng khi có thay đổi |
| `categories:all:v{n}` | 300s | Danh sách danh mục + `productCount` |
| `products:list:v{n}:{page}:{limit}:{cat}:{q}:{sort}:{min}:{max}` | 60s | Trang danh sách sản phẩm |
| `product:{id}` | 60s | Chi tiết sản phẩm + ảnh |
| `product:slug:{slug}` → id | 300s | Ánh xạ slug → id |
| `login:fail:{ip}` | 900s | Bộ đếm đăng nhập sai (ngưỡng 5 → 429) |

**Chiến lược:** cache-aside + **version key**. Vì KV không xóa theo prefix, khi admin đổi sản phẩm/danh mục/ảnh, `invalidateCatalog()` tăng `catalog:version` (mọi key danh sách/danh mục cũ tự vô hiệu) và xóa trực tiếp `product:{id}` / `product:slug:{slug}`. Đặt/hủy đơn cũng truyền `productIds` để xóa cache chi tiết sau khi trừ/hoàn tồn.

---

## 6. Storage (Cloudflare R2)

- Bucket binding: `R2_BUCKET` (`penstore-images`). Local: Miniflare; production: bucket thật + custom domain.
- Key: `products/{crypto.randomUUID()}.{jpg|png|webp}` — không dùng tên file gốc.
- Validate: MIME thuộc `image/jpeg|png|webp`, `0 < size <= 2MB`, tối đa 5 ảnh/sản phẩm.
- DB chỉ lưu `image_key`; URL được tạo bằng `IMAGE_BASE_URL` (`backend/src/utils/image.ts`) — đổi domain không cần migrate.
- Xóa ảnh: xóa row `product_images` + `BUCKET.delete(key)`; nếu ảnh là ảnh chính, tự nâng ảnh còn lại có `sortOrder` nhỏ nhất lên `products.image_key`.

---

## 7. Kiểm tra nhanh bằng SQL

```bash
# từ backend
npx wrangler d1 execute D1_DATABASE --local --command "SELECT COUNT(*) FROM products;"
```
