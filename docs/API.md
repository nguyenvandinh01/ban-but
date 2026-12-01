# PenStore — Tài liệu API (Giai đoạn 3)

Base URL local: `http://localhost:8787/api/v1`  
Worker: HonoJS trên Cloudflare Workers · Response: JSON · Auth: cookie `session` (JWT).

---

## 1. Quy ước chung

### Envelope

```json
// Thành công
{ "success": true, "data": <T>, "message": "tuỳ chọn" }

// Lỗi
{ "success": false, "error": { "code": "MÃ_LỖI", "message": "...", "details": [...] } }
```

### Phân quyền

| Ký hiệu | Ý nghĩa |
|---------|---------|
| `public` | Không cần đăng nhập |
| `customer` | Cần cookie `session` hợp lệ, tài khoản chưa bị khóa (admin cũng thỏa mãn) |
| `admin` | Cần cookie `session` hợp lệ + `role = admin` |

### Xác thực

- `POST /auth/register` và `/auth/login` trả header `Set-Cookie: session=<JWT>; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800` (`Secure` được bật khi origin là HTTPS).
- Frontend gửi kèm cookie qua `credentials: 'include'`.
- Mật khẩu hash bằng **PBKDF2-SHA256, 100.000 iterations, salt 16 bytes** (Web Crypto API). Workers giới hạn PBKDF2 ở 100.000 iterations; local Miniflare từng cho phép 150.000 nên đã điều chỉnh khi deploy production.
- JWT HS256 hết hạn sau 7 ngày; middleware kiểm tra lại user trong D1 trên mỗi request và từ chối nếu tài khoản bị khóa (`403 ACCOUNT_LOCKED`).
- CSRF: mọi phương thức khác GET/HEAD/OPTIONS phải có `Origin` nằm trong `ALLOWED_ORIGIN`.

### Validation & lỗi

Mọi body/query/param đều qua Zod. Lỗi validation trả `400 VALIDATION_ERROR` kèm `details` là mảng issue.

| Code | HTTP | Code | HTTP |
|------|------|------|------|
| `VALIDATION_ERROR` | 400 | `NOT_FOUND` | 404 |
| `CART_EMPTY` | 400 | `EMAIL_EXISTS` | 409 |
| `INVALID_CREDENTIALS` | 401 | `SLUG_EXISTS` / `NAME_EXISTS` | 409 |
| `UNAUTHORIZED` | 401 | `OUT_OF_STOCK` | 409 |
| `FORBIDDEN` | 403 | `PRODUCT_UNAVAILABLE` | 409 |
| `ACCOUNT_LOCKED` | 403 | `CATEGORY_IN_USE` | 409 |
| `CSRF_REJECTED` | 403 | `INVALID_STATUS_TRANSITION` | 409 |
| `TOO_MANY_ATTEMPTS` | 429 | `ALREADY_RESTOCKED` | 409 |
| `INVALID_FILE` / `INVALID_TYPE` / `TOO_LARGE` | 400 | `CATEGORY_NOT_FOUND` | 409 |
| `CANNOT_LOCK_SELF` | 409 | `INTERNAL_ERROR` | 500 |

---

## 2. Danh sách endpoint

### 2.1. Health & Auth

| Method | Endpoint | Quyền | Chức năng |
|--------|----------|-------|-----------|
| GET | `/health` | public | Kiểm tra D1 + KV + R2 |
| POST | `/auth/register` | public | Đăng ký customer |
| POST | `/auth/login` | public | Đăng nhập |
| POST | `/auth/logout` | public | Xóa cookie |
| GET | `/auth/me` | customer | Thông tin tài khoản hiện tại |

### 2.2. Sản phẩm & danh mục (public)

| Method | Endpoint | Quyền | Chức năng |
|--------|----------|-------|-----------|
| GET | `/products` | public | Danh sách, tìm kiếm, lọc, sort, phân trang |
| GET | `/products/:slug` | public | Chi tiết + danh sách ảnh |
| GET | `/categories` | public | Danh mục kèm `productCount` |
| GET | `/categories/:slug` | public | Chi tiết danh mục |

**Query `GET /products`:** `page` (≥1, default 1), `limit` (1–48, default 12), `category` (slug), `q`, `sort` = `newest|price_asc|price_desc|name`, `minPrice`, `maxPrice`.

### 2.3. Giỏ hàng & đơn hàng (customer)

| Method | Endpoint | Quyền | Chức năng |
|--------|----------|-------|-----------|
| GET | `/cart` | customer | Xem giỏ + `subtotal` |
| POST | `/cart/items` | customer | `{ productId, quantity }` |
| PUT | `/cart/items/:productId` | customer | `{ quantity }` |
| DELETE | `/cart/items/:productId` | customer | Xóa 1 item |
| DELETE | `/cart` | customer | Xóa toàn giỏ |
| POST | `/orders` | customer | Đặt hàng (bắt buộc header `Idempotency-Key`) |
| GET | `/orders` | customer | Lịch sử đơn (có `?status=`) |
| GET | `/orders/history` | customer | Alias của `/orders` |
| GET | `/orders/:id` | customer | Chi tiết đơn của mình |
| POST | `/orders/:id/cancel` | customer | Hủy đơn `pending` + hoàn tồn |
| PATCH | `/users/me` | customer | Cập nhật `fullName` / `phone` |

### 2.4. Admin

| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| POST | `/admin/categories` | Tạo danh mục |
| PUT | `/admin/categories/:id` | Sửa danh mục |
| DELETE | `/admin/categories/:id` | Xóa (chỉ khi không còn sản phẩm) |
| POST | `/admin/products` | Tạo sản phẩm |
| PUT | `/admin/products/:id` | Sửa sản phẩm (giá, tồn, `isActive`...) |
| DELETE | `/admin/products/:id` | Xóa mềm (`is_active = 0`) |
| PATCH | `/admin/products/:id/stock` | `{ stockQuantity }` |
| POST | `/admin/products/:id/images` | `{ imageKeys: string[] }` (≤ 5 ảnh) |
| DELETE | `/admin/products/:id/images/:imageId` | Xóa ảnh (D1 + R2) |
| POST | `/admin/uploads` | Upload `multipart/form-data`, field `file` |
| GET | `/admin/orders` | Mọi đơn, lọc `?status=`, phân trang |
| GET | `/admin/orders/:id` | Chi tiết đơn + item |
| PATCH | `/admin/orders/:id/status` | `{ status }` |
| POST | `/admin/orders/:id/restock` | Hoàn tồn dự phòng (khi `restocked = 0`) |
| GET | `/admin/users` | Danh sách user, phân trang |
| PATCH | `/admin/users/:id` | Sửa `fullName`/`phone`/`role` |
| PATCH | `/admin/users/:id/lock` | Khóa tài khoản |
| PATCH | `/admin/users/:id/unlock` | Mở khóa tài khoản |

> Tất cả `/admin/*` đều là `requireAdmin`.

---

## 3. Request / Response mẫu

### Đăng ký

```http
POST /api/v1/auth/register
Content-Type: application/json
```

```json
{ "email": "khach@gmail.com", "password": "matkhau123", "fullName": "Nguyễn Văn A", "phone": "0912345678" }
```

```json
{
  "success": true,
  "data": { "id": "u_01", "email": "khach@gmail.com", "fullName": "Nguyễn Văn A", "phone": "0912345678", "role": "customer" },
  "message": "Đăng ký thành công"
}
```

### Đăng nhập

```json
{ "email": "khach@gmail.com", "password": "matkhau123" }
```

```json
{ "success": true, "data": { "id": "u_01", "email": "khach@gmail.com", "fullName": "Nguyễn Văn A", "phone": "0912345678", "role": "customer" }, "message": "Đăng nhập thành công" }
```

### Danh sách sản phẩm

```http
GET /api/v1/products?category=but-gel&q=signo&sort=price_asc&page=1&limit=12
```

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "p_01",
        "categoryId": "seed_cat_02",
        "name": "Bút gel Uni-ball Signo 0.5",
        "slug": "but-gel-uni-ball-signo-05",
        "description": "...",
        "price": 22000,
        "stockQuantity": 60,
        "imageUrl": null,
        "isActive": true
      }
    ],
    "meta": { "page": 1, "limit": 12, "total": 1, "totalPages": 1 }
  }
}
```

### Chi tiết sản phẩm

```json
{
  "success": true,
  "data": {
    "id": "p_01", "name": "Bút gel Uni-ball Signo 0.5", "price": 22000,
    "stockQuantity": 60, "imageUrl": "http://localhost:8787/images/products/uuid.webp",
    "isActive": true,
    "images": [{ "id": "img_01", "url": "http://localhost:8787/images/products/uuid.webp", "sortOrder": 0 }]
  }
}
```

### Thêm vào giỏ

```json
{ "productId": "p_01", "quantity": 2 }
```

```json
{
  "success": true,
  "data": {
    "items": [{ "productId": "p_01", "name": "Bút gel Uni-ball Signo 0.5", "price": 22000, "quantity": 2, "lineTotal": 44000 }],
    "subtotal": 44000
  }
}
```

### Đặt hàng (idempotent)

```http
POST /api/v1/orders
Idempotency-Key: 7f3a9c2e-order-001
```

```json
{
  "recipientName": "Nguyễn Văn A",
  "recipientPhone": "0912345678",
  "shippingAddress": "12 Nguyễn Du, TP. Thái Nguyên",
  "note": "Giao giờ hành chính"
}
```

```json
{
  "success": true,
  "data": {
    "id": "o_01", "status": "pending", "totalAmount": 44000,
    "recipientName": "Nguyễn Văn A", "recipientPhone": "0912345678",
    "shippingAddress": "12 Nguyễn Du, TP. Thái Nguyên", "note": "Giao giờ hành chính",
    "createdAt": 1764489600000, "updatedAt": 1764489600000,
    "items": [{ "productId": "p_01", "productName": "Bút gel Uni-ball Signo 0.5", "quantity": 2, "unitPrice": 22000 }]
  },
  "message": "Đặt hàng thành công"
}
```

Gửi lại **cùng** `Idempotency-Key` → HTTP `200`, cùng `order.id`, message `Đơn hàng đã tồn tại (idempotent replay)`. Không trừ tồn lần 2.

### Upload ảnh

```http
POST /api/v1/admin/uploads
Content-Type: multipart/form-data
file: <PNG/JPEG/WebP, ≤ 2MB>
```

```json
{
  "success": true,
  "data": { "key": "products/9f1c....webp", "url": "http://localhost:8787/images/products/9f1c....webp" },
  "message": "Upload thành công"
}
```

### Cập nhật trạng thái đơn

```json
{ "status": "confirmed" }
```

```json
{ "success": true, "data": { "id": "o_01", "status": "confirmed", "...": "..." } }
```

### Lỗi mẫu

```json
{ "success": false, "error": { "code": "OUT_OF_STOCK", "message": "Số lượng vượt quá tồn kho" } }
```

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Dữ liệu đầu vào không hợp lệ", "details": [{ "path": ["password"], "message": "Too small: expected string to have >=8 characters" }] } }
```

---

## 4. Vòng đời đơn hàng

```text
pending ──confirmed──> confirmed ──shipping──> shipping ──completed──> completed
   └──────────────────────cancelled──────────────────────┘
confirmed ──cancelled──> cancelled
```

- Chuyển sai luồng → `409 INVALID_STATUS_TRANSITION`.
- `cancelOrder` (customer hoặc admin) chỉ áp dụng cho `pending`/`confirmed`, **hoàn tồn trong cùng D1 batch** và đặt `restocked = 1`.
- `POST /admin/orders/:id/restock` chỉ dành cho đơn đã `cancelled` mà `restocked = 0`; nếu đã hoàn → `409 ALREADY_RESTOCKED`.

---

## 5. Kiểm thử

```bash
# API phải đang chạy: npm run dev:api
npm run test:smoke -w @penstore/api
```

Script `scripts/smoke-test.mjs` thực hiện 64 kiểm tra: public read, search/filter/sort/paginate, validation, auth/RBAC, CRUD admin, upload R2, cart, idempotency, trừ/hoàn tồn, state machine, khóa/mở khóa, cache invalidation, xóa mềm.
