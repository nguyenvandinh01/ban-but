# PenStore — Tài liệu Thiết kế Hệ thống (Giai đoạn 1)

> **Dự án:** PenStore — Website bán bút trực tuyến  
> **Giai đoạn:** Phân tích và Thiết kế hệ thống  
> **Vai trò người viết:** Kiến trúc sư phần mềm (Senior Software Architect)  
> **Trạng thái:** Chờ xác nhận để chuyển sang Giai đoạn 2 (Khởi tạo dự án)  
> **Ngày cập nhật:** 2026-11-30

---

## 0. Phạm vi, giả định và nguyên tắc thiết kế

### 0.1. Phạm vi bao gồm (In-scope)

- Khách hàng: duyệt/tìm kiếm sản phẩm, quản lý giỏ hàng, đặt hàng, xem lịch sử đơn hàng.
- Quản trị viên: quản lý danh mục, sản phẩm (kèm hình ảnh), đơn hàng.
- Xác thực: đăng ký, đăng nhập, đăng xuất; phân quyền `customer` / `admin`.
- Hạ tầng: D1 (dữ liệu), KV (cache), R2 (hình ảnh), triển khai Pages + Workers.

### 0.2. Phạm vi loại trừ (Out-of-scope) — theo yêu cầu

- Không tích hợp AI chatbot.
- Không tích hợp cổng thanh toán trực tuyến (MoMo, VNPay, Stripe...). **Thanh toán khi nhận hàng (COD)** là phương thức duy nhất.
- Không xây dựng các tính năng ngoài phạm vi: đánh giá/sản phẩm yêu thích, mã giảm giá, voucher, affiliate, blog, thông báo email/SMS, dashboard phân tích nâng cao.

### 0.3. Giả định nghiệp vụ (đã cố ý đơn giản hóa)

| # | Giả định | Lý do |
|---|----------|-------|
| A1 | **Giỏ hàng gắn với tài khoản**; khách phải đăng nhập mới thêm vào giỏ và đặt hàng. Khách chưa đăng nhập chỉ duyệt/tìm kiếm. | Giảm đáng kể độ phức tạp (không cần guest cart, không cần merge cart lúc login), phù hợp quy mô đồ án. |
| A2 | **Chỉ COD**. Đơn hàng ở trạng thái `pending` khi tạo; admin xác nhận và cập nhật trạng thái. | Loại bỏ hoàn toàn integration thanh toán và webhook. |
| A3 | **Một giá bán, không có giảm giá** trên sản phẩm. `total_amount` được chốt tại thời điểm đặt hàng. | Đủ cho nghiệp vụ bán bút, dễ kiểm chứng. |
| A4 | **Tồn kho được trừ khi đặt hàng thành công**, dùng transaction/batch của D1. | D1 có cơ chế batch nguyên tử; đủ cho tải của đồ án. |
| A5 | **Xóa sản phẩm là xóa mềm** (`is_active = 0`). | Giữ nguyên lịch sử trong `order_items`; tránh phá vỡ khóa ngoại. |
| A6 | **Mỗi user có một vai trò duy nhất** (`customer` hoặc `admin`). Admin được tạo thủ công qua seed script. | Đơn giản, dễ kiểm soát; không cần giao diện cấp quyền. |
| A7 | Đơn vị tiền tệ: **VNĐ**, lưu dưới dạng `INTEGER` (số nguyên). Không lưu số thập phân. | Tránh sai số floating point; giá bút thường là số ngàn/ngàn lẻ. |
| A8 | Thời gian lưu dưới dạng **Unix timestamp (milliseconds)** kiểu `INTEGER`. | Tương thích tự nhiên với SQLite/D1 và Drizzle (`timestamp_ms`). |

### 0.4. Nguyên tắc thiết kế

1. **Đơn giản trước, tối ưu sau:** mọi thành phần đều có thể giải thích được trong vài phút.
2. **Nhất quán đầu cuối:** tên field, enum trạng thái, tên endpoint và đường dẫn thư mục được dùng xuyên suốt tài liệu và sẽ được dùng xuyên suốt các giai đoạn sau.
3. **Stateless backend:** Worker không lưu session trên đĩa; auth dùng JWT trong cookie `httpOnly`.
4. **Cloudflare-native:** không dùng thư viện Node.js đòi hỏi filesystem/process; dùng Web Crypto API, Drizzle cho D1, bindings cho KV/R2.
5. **Contract-first:** frontend và backend chia sẻ kiểu dữ liệu qua package `packages/shared`.

---

# 1. Phân tích bài toán

## 1.1. Mục tiêu hệ thống

Xây dựng một website bán bút trực tuyến phục vụ việc **trình bày sản phẩm, tìm kiếm, đặt hàng và quản lý đơn hàng**, chạy hoàn toàn trên nền tảng Cloudflare với chi phí thấp, triển khai đơn giản và dễ bảo trì cho một đồ án tốt nghiệp.

Mục tiêu cụ thể:

- Cho phép khách hàng tiếp cận danh mục bút (bút bi, bút gel, bút dạ, bút máy, bộ sưu tập...) và đặt hàng qua giao diện web thân thiện trên cả desktop và mobile.
- Cho phép quản trị viên cập nhật sản phẩm, hình ảnh và trạng thái đơn hàng mà không cần can thiệp vào code hay database trực tiếp.
- Đảm bảo dữ liệu đơn hàng và tồn kho luôn nhất quán; phân quyền rõ ràng giữa khách hàng và quản trị viên.
- Chứng minh được khả năng sử dụng hệ sinh thái Cloudflare (D1, KV, R2, Workers, Pages) trong một ứng dụng thực tế.

## 1.2. Đối tượng sử dụng

| Đối tượng | Đặc điểm | Nhu cầu chính |
|-----------|----------|---------------|
| **Khách hàng (Customer)** | Người mua bút, có thể chưa đăng nhập khi duyệt; phải đăng nhập khi đặt hàng. | Xem/tìm bút, so sánh giá, cho vào giỏ, đặt hàng COD, xem đơn của mình. |
| **Quản trị viên (Admin)** | Chủ cửa hàng / người được ủy quyền. | Quản lý danh mục, sản phẩm, hình ảnh, theo dõi và xử lý đơn hàng. |
| **Người vận hành hệ thống (Developer)** | Sinh viên trong nhóm triển khai. | Khởi tạo migrations, seed dữ liệu, cấu hình bindings, deploy. |

> Không có vai trò "shipper" riêng trong giai đoạn này — admin trực tiếp cập nhật trạng thái `shipping`/`completed`.

## 1.3. Chức năng của khách hàng

| ID | Chức năng | Mô tả |
|----|-----------|-------|
| C1 | Xem danh sách sản phẩm | Phân trang, lọc theo danh mục/khoảng giá, sắp xếp theo giá/mới nhất/tên. |
| C2 | Tìm kiếm sản phẩm | Tìm theo tên (và mô tả ngắn) bằng từ khóa; kết hợp được với bộ lọc. |
| C3 | Xem chi tiết sản phẩm | Hình ảnh, giá, tồn kho, mô tả, danh mục. |
| C4 | Xem danh mục | Danh sách danh mục kèm số lượng sản phẩm còn kinh doanh. |
| C5 | Đăng ký tài khoản | Email + mật khẩu + họ tên + số điện thoại. |
| C6 | Đăng nhập / đăng xuất | Nhận JWT trong cookie `httpOnly`; đăng xuất xóa cookie. |
| C7 | Quản lý giỏ hàng | Thêm, đổi số lượng, xóa từng item, xóa toàn giỏ; xem tạm tính. |
| C8 | Đặt hàng | Nhập thông tin nhận hàng (người nhận, SĐT, địa chỉ, ghi chú), chốt đơn COD. |
| C9 | Xem lịch sử đơn hàng | Danh sách đơn của chính mình kèm trạng thái; xem chi tiết từng đơn. |
| C10 | Xem hồ sơ cá nhân | Thông tin tài khoản hiện tại (`GET /me`). |

## 1.4. Chức năng của quản trị viên

| ID | Chức năng | Mô tả |
|----|-----------|-------|
| A1 | Quản lý danh mục | Thêm, sửa tên/slug/mô tả, xóa danh mục (chỉ khi không còn sản phẩm). |
| A2 | Quản lý sản phẩm | Thêm, sửa (giá, tồn kho, mô tả, danh mục, trạng thái kinh doanh), xóa mềm. |
| A3 | Quản lý hình ảnh | Upload nhiều ảnh/product lên R2, đặt ảnh chính, xóa ảnh. |
| A4 | Quản lý đơn hàng | Xem tất cả đơn, lọc theo trạng thái, xem chi tiết, cập nhật trạng thái. |
| A5 | Xem danh sách khách hàng | Danh sách user (chỉ đọc) để phục vụ tra cứu đơn. |
| A6 | (Kế thừa) | Admin cũng có toàn bộ quyền của khách hàng. |

## 1.5. Các nghiệp vụ chính

| Nghiệp vụ | Tóm tắt | Thực thể tham gia |
|-----------|---------|-------------------|
| **NV1 — Kinh doanh sản phẩm** | Tạo danh mục → thêm sản phẩm → upload ảnh → công bố (`is_active=1`). | Category, Product, ProductImage, R2 |
| **NV2 — Mua hàng** | Duyệt/tìm → thêm giỏ → đặt hàng → trừ tồn kho → admin xử lý đơn. | Product, CartItem, Order, OrderItem |
| **NV3 — Quản lý tồn kho** | Cập nhật `stock_quantity`; kiểm tra tồn trước khi chốt đơn; trừ tồn trong transaction. | Product, Order |
| **NV4 — Xác thực & phân quyền** | Đăng ký → hash mật khẩu → phát JWT → middleware kiểm tra role cho route admin. | User, KV (rate-limit), Web Crypto |
| **NV5 — Cache dữ liệu đọc nhiều** | Cache danh mục & chi tiết sản phẩm trong KV; invalidate khi admin thay đổi. | KV, Product, Category |

## 1.6. Input và Output của hệ thống

### Input

| Nguồn | Dữ liệu | Ví dụ |
|-------|---------|-------|
| Khách hàng (form) | Thông tin đăng ký/đăng nhập, từ khóa tìm kiếm, bộ lọc, số lượng, thông tin nhận hàng. | `{ "email": "khach@gmail.com", "password": "..." }` |
| Quản trị viên (form) | Thông tin danh mục/sản phẩm, file ảnh, trạng thái đơn. | `{ "name": "Bút gel", "price": 15000 }` |
| File upload | Ảnh sản phẩm (JPEG/PNG/WebP, ≤ 2MB/ảnh, tối đa 5 ảnh). | `product-abc123-1.webp` |
| Biến môi trường / bindings | D1, KV, R2, JWT_SECRET, domain. | `DB`, `CACHE`, `BUCKET` |

### Output

| Đích | Dữ liệu | Ví dụ |
|------|---------|-------|
| Trình duyệt khách | HTML/JS/CSS (Pages) + JSON response từ API. | `{ "success": true, "data": { ... } }` |
| Trình duyệt admin | Giao diện quản lý + JSON response. |Danh sách đơn kèm trạng thái |
| R2 | Ảnh sản phẩm, trả về public URL. | `https://images.penstore.dev/products/x.webp` |
| D1 | Bản ghi sản phẩm, giỏ hàng, đơn hàng. | `orders`, `order_items` |
| KV | Cache entries có TTL. | `product:abc123` |

---

# 2. Phân tích nghiệp vụ (Quy trình)

## 2.1. Quy trình xem và tìm kiếm sản phẩm

1. Khách mở trang chủ → frontend gọi `GET /api/v1/products?page=1&limit=12`.
2. Backend kiểm tra cache KV theo key `products:list:{page}:{limit}:{category}:{search}:{sort}`.
   - **Hit:** trả về dữ liệu cache (giảm tải D1).
   - **Miss:** Drizzle truy vấn D1 → ghi vào KV với TTL **60s** → trả về.
3. Khách nhập từ khóa/chọn danh mục → frontend gọi lại endpoint với query params tương ứng → tạo cache key mới.
4. Khách bấm vào một sản phẩm → `GET /api/v1/products/:slug` → ưu tiên đọc KV key `product:{id}` (cần resolve slug→id qua D1 hoặc cache slug→id).
5. Khi admin thêm/sửa/xóa sản phẩm hoặc danh mục → backend **xóa các key cache liên quan** (invalidate) để lần đọc sau luôn lấy dữ liệu mới.

> Quyết định: dùng **cache-aside + invalidate chủ động**. TTL chỉ là lớp an toàn, không phải cơ chế cập nhật chính.

## 2.2. Quy trình thêm sản phẩm vào giỏ hàng

1. Khách bấm "Thêm vào giỏ" → frontend kiểm tra đã đăng nhập chưa.
   - Chưa đăng nhập → chuyển hướng trang đăng nhập (theo giả định A1).
2. Gửi `POST /api/v1/cart/items` `{ productId, quantity }`.
3. Backend:
   - Validate `quantity > 0` (Zod).
   - Kiểm tra sản phẩm tồn tại và `is_active = 1`.
   - Kiểm tra `quantity <= stock_quantity`.
   - `INSERT ... ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = quantity + excluded.quantity` (hoặc cộng trong code sau khi đọc).
4. Trả về giỏ hàng cập nhật kèm `subtotal`.
5. Frontend cập nhật badge số lượng trên header.

## 2.3. Quy trình đặt hàng (Checkout)

```mermaid
sequenceDiagram
    actor U as Khách hàng
    participant FE as React SPA
    participant API as Hono Worker
    participant D1 as Cloudflare D1
    participant KV as Workers KV

    U->>FE: Nhập thông tin nhận hàng, bấm "Đặt hàng"
    FE->>API: POST /api/v1/orders (recipientName, phone, address, note)
    API->>API: Auth middleware + Zod validate
    API->>D1: SELECT cart_items JOIN products (kèm giá, tồn)
    alt Giỏ rỗng / sản phẩm ngừng bán / tồn không đủ
        API-->>FE: 400 / 409 (kèm mã lỗi cụ thể)
    else Hợp lệ
        API->>D1: BEGIN batch (nguyên tử)
        API->>D1: INSERT orders (status = pending, total_amount)
        API->>D1: INSERT order_items (snapshot unit_price)
        API->>D1: UPDATE products SET stock_quantity = stock_quantity - qty
        API->>D1: DELETE cart_items WHERE user_id = ?
        API->>D1: COMMIT batch
        API->>KV: XÓA cache product:{id} và products:list:*
        API-->>FE: 201 { orderId, status: "pending", totalAmount }
        FE-->>U: Thông báo "Đặt hàng thành công, chờ xác nhận"
    end
```

**Ý nghĩa kỹ thuật:** `unit_price` được **snapshot** lại tại thời điểm đặt hàng để lịch sử đơn không bị thay đổi khi admin đổi giá. Toàn bộ thao tác ghi được góm trong **D1 batch** để đảm bảo nguyên tử (không có tình trạng "đã trừ tồn nhưng chưa có đơn").

## 2.4. Quy trình quản lý đơn hàng (Admin)

1. Admin đăng nhập → JWT có `role = admin` → middleware `requireAdmin` cho phép truy cập `/api/v1/admin/*`.
2. `GET /api/v1/admin/orders?status=pending` → danh sách đơn (mới nhất trước), lọc theo trạng thái.
3. Admin mở chi tiết đơn → `GET /api/v1/admin/orders/:id` (kèm `order_items` + thông tin khách).
4. Admin đổi trạng thái → `PATCH /api/v1/admin/orders/:id/status` `{ "status": "confirmed" }`.

**Vòng đời trạng thái (state machine):**

```mermaid
stateDiagram-v2
    [*] --> pending: Khách đặt hàng
    pending --> confirmed: Admin xác nhận
    confirmed --> shipping: Admin giao hàng
    shipping --> completed: Admin hoàn tất
    pending --> cancelled: Admin/Khách hủy (chưa xác nhận)
    confirmed --> cancelled: Admin hủy (có lý do)
    completed --> [*]
    cancelled --> [*]
```

> **Quy tắc tồn kho khi hủy:** nếu đơn bị hủy ở `pending`/`confirmed`, admin có nút "Hoàn tồn" → trong một batch: cộng lại `stock_quantity` cho từng `order_item` và chuyển trạng thái `cancelled`. Đơn `shipping`/`completed` không cho hủy qua API thông thường.

## 2.5. Quy trình quản lý sản phẩm (Admin)

1. Admin chọn danh mục → `POST /api/v1/admin/categories` (hoặc dùng dữ liệu seed sẵn).
2. `POST /api/v1/admin/products` → tạo sản phẩm với `is_active = 0` (nháp).
3. Upload ảnh: `POST /api/v1/admin/uploads` (`multipart/form-data`) → Worker kiểm tra MIME + kích thước → tạo key `products/{uuid}-{index}.{ext}` → `BUCKET.put(key, file)` → trả về `{ key, url }`.
4. `POST /api/v1/admin/products/:id/images` → lưu `product_images` (ảnh đầu tiên làm ảnh chính, đồng bộ `products.image_key`).
5. `PUT /api/v1/admin/products/:id` → chỉnh giá/tồn/mô tả → đổi `is_active = 1` để công bố.
6. Sau mỗi thay đổi → invalidate cache: `product:{id}`, `product:slug:{slug}`, `products:list:*`, `categories:all`.
7. Xóa sản phẩm → `PATCH /api/v1/admin/products/:id` với `is_active = 0` (xóa mềm, giữ lịch sử).

## 2.6. Quy trình đăng ký và đăng nhập

**Đăng ký (`POST /api/v1/auth/register`)**

1. Frontend gửi `{ email, password, fullName, phone }`.
2. Backend validate (Zod): email đúng định dạng, `password >= 8` ký tự, họ tên không rỗng.
3. Kiểm tra email trùng → `409 EMAIL_EXISTS`.
4. Tạo `salt` ngẫu nhiên 16 bytes bằng `crypto.getRandomValues`.
5. Hash mật khẩu bằng **PBKDF2 (Web Crypto API)**, thuật toán `SHA-256`, **150.000 iterations**, output 256-bit. Lưu chuỗi dạng `pbkdf2$150000$<salt_b64>$<hash_b64>` vào `password_hash`.
6. `INSERT users` với `role = 'customer'`, `id = crypto.randomUUID()`.
7. Phát JWT (payload: `{ sub, email, role }`, hạn **7 ngày**) ký bằng `JWT_SECRET` qua Web Crypto (HMAC-SHA256), đặt vào cookie: `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`.
8. Trả về thông tin user (không trả password_hash).

**Đăng nhập (`POST /api/v1/auth/login`)**

1. Validate input → tra cứu user theo email.
2. Tách salt/iterations từ `password_hash` → PBKDF2 lại mật khẩu nhập vào → so sánh bằng `crypto.subtle` (so sánh constant-time tự triển khai đơn giản).
3. Sai → `401 INVALID_CREDENTIALS` (**không** phân biệt "sai email" hay "sai mật khẩu" để tránh user enumeration).
4. Thành công → phát JWT mới, set cookie như trên → trả về user.

**Bảo vệ brute-force (nhẹ, tận dụng KV):** sau 5 lần đăng nhập sai cho cùng IP/email trong 15 phút → trả `429 TOO_MANY_ATTEMPTS`. Dùng KV key `login:fail:{ip}` với TTL 900s. Đây là lớp bảo vệ đơn giản, không cần dịch vụ bên thứ ba.

**Đăng xuất (`POST /api/v1/auth/logout`)** → xóa cookie bằng `Max-Age=0`. Vì JWT stateless, token cũ hết hạn tự nhiên trong 7 ngày (được chấp nhận ở quy mô đồ án; xem thêm §7.1).

---

# 3. Thiết kế kiến trúc

## 3.1. Kiến trúc tổng thể

Hệ thống theo mô hình **SPA + REST API chạy trên Cloudflare edge**, không có máy chủ vật lý:

- **Frontend** là một React SPA được Vite build ra các file tĩnh, deploy trên **Cloudflare Pages**.
- **Backend** là một **Cloudflare Worker** duy nhất chạy Hono, deploy riêng (ví dụ `api.penstore.dev`).
- Frontend gọi API qua HTTPS tới domain của Worker. Trình duyệt tự động gửi cookie JWT kèm theo request (cấu hình `credentials: 'include'`).
- Worker được **bind** trực tiếp tới D1, KV, R2 thông qua `wrangler.toml` — không dùng TCP/connection pool hay HTTP SDK riêng.

```mermaid
flowchart TB
    subgraph Client["Thiết bị khách hàng"]
        Browser["Trình duyệt<br/>React SPA (React Router)"]
    end

    subgraph CF["Cloudflare Edge Network"]
        Pages["Cloudflare Pages<br/>Static assets (dist/)"]

        subgraph WorkerApp["Cloudflare Worker — Hono API (api.penstore.dev)"]
            MW["Middleware lớp:<br/>CORS • Logger • Error handler<br/>Auth (JWT) • RBAC • Zod validate"]
            Routes["Router /api/v1<br/>auth • products • categories<br/>cart • orders • admin • uploads"]
            MW --> Routes
        end

        D1[("D1 (SQLite)<br/>penstore-db")]
        KV[("Workers KV<br/>PENSTORE_CACHE")]
        R2[("R2 Bucket<br/>penstore-images")]
    end

    Browser -->|"1. Trang web (HTML/JS/CSS)"| Pages
    Browser -->|"2. REST JSON + cookie JWT"| MW
    Routes -->|"Drizzle ORM (SQL)"| D1
    Routes -->|"get / put (TTL)"| KV
    Routes -->|"put / get / delete object"| R2
    R2 -.->|"Public URL (images.penstore.dev)"| Browser
```

## 3.2. Vai trò của Frontend và Backend

### Frontend (React + Vite + TypeScript) — triển khai trên Pages

- Render giao diện: trang chủ, danh sách/chi tiết sản phẩm, giỏ hàng, checkout, lịch sử đơn, trang đăng nhập/đăng ký, khu vực admin.
- Quản lý **UI state** bằng React Context (auth user, cart) + React Query/TanStack Query cho server state (cache response, revalidation) — hoặc `fetch` thuần nếu muốn tối giản. *Khuyến nghị: TanStack Query vì giảm số lượng useEffect thủ công.*
- Gọi API qua một `apiClient` duy nhất (axios hoặc fetch wrapper) với `baseURL = import.meta.env.VITE_API_URL`, `withCredentials = true`.
- **Không** chứa secret, **không** trực tiếp truy cập D1/KV/R2.
- Chạy router phía client (`react-router-dom`); route admin được guard bởi `role` từ `/me`.

### Backend (Hono + TypeScript) — chạy trên Worker

- Định nghĩa REST API, validate input, xác thực & phân quyền, thực thi nghiệp vụ.
- Truy cập dữ liệu qua **Drizzle ORM** (`drizzle-orm/d1`) — SQL được tham số hóa, chống SQL injection.
- Đọc/ghi cache KV, upload/delete ảnh R2.
- Trả về response envelope thống nhất; xử lý lỗi tập trung ở `app.onError`.
- **Không** render HTML (không dùng SSR trong giai đoạn này).

> **Vì sao không SSR?** Đồ án tập trung vào API + SPA; SSR trên Workers cần thêm adapter (ví dụ React Router v7 / Remix), tăng độ phức tạp. SPA tĩnh trên Pages là lựa chọn đơn giản nhất và vẫn đáp ứng đầy đủ yêu cầu.

## 3.3. Cách Frontend giao tiếp với Backend

| Khía cạnh | Quyết định |
|-----------|------------|
| Giao thức | HTTPS, JSON (`Content-Type: application/json`), riêng upload dùng `multipart/form-data`. |
| Base URL | `https://api.penstore.dev/api/v1` (production) / `http://localhost:8787/api/v1` (local). |
| Auth | Cookie `session` (httpOnly) tự động được trình duyệt gửi kèm; frontend **không** lưu token trong localStorage. |
| CORS | Worker chỉ cho phép origin của Pages (`https://penstore.dev`, `https://*.penstore.pages.dev`), `credentials: true`. |
| Response envelope | `{ success, data, message? }` cho thành công; `{ success: false, error: { code, message, details? } }` cho lỗi. |
| Phân trang | Query `page` (default 1), `limit` (default 12, max 48); response kèm `meta: { page, limit, total, totalPages }`. |
| Lỗi | Dùng HTTP status chuẩn: 400 (validate), 401 (chưa đăng nhập), 403 (sai role), 404, 409 (conflict/trùng/hết hàng), 429, 500. |

**Ví dụ request/response thành công:**

```http
GET /api/v1/products?category=but-gel&page=1&limit=12 HTTP/1.1
Cookie: session=eyJhbGciOi...
```

```json
{
  "success": true,
  "data": {
    "items": [
      { "id": "p_01", "slug": "but-gel-xanh", "name": "Bút gel xanh", "price": 15000, "imageUrl": "https://images.penstore.dev/products/p_01-1.webp" }
    ],
    "meta": { "page": 1, "limit": 12, "total": 48, "totalPages": 4 }
  }
}
```

## 3.4. Cách Backend kết nối D1, KV và R2

Tất cả được **bind qua `wrangler.toml`** và truy cập qua `Env` (kiểu TypeScript do `wrangler types` sinh ra). Không dùng SDK HTTP của Cloudflare từ trong Worker.

```toml
# apps/api/wrangler.toml (tóm tắt)
name = "penstore-api"
main = "src/index.ts"
compatibility_date = "2026-11-30"
compatibility_flags = ["nodejs_compat"]

[[d1_databases]]
binding = "DB"
database_name = "penstore-db"
database_id = "<d1-database-id>"

[[kv_namespaces]]
binding = "CACHE"
id = "<kv-namespace-id>"

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "penstore-images"

[vars]
JWT_SECRET = ""          # Production: dùng `wrangler secret put JWT_SECRET`
ALLOWED_ORIGIN = "https://penstore.dev"
```

### 3.4.1. D1 + Drizzle ORM

- Khởi tạo: `drizzle(env.DB)` từ `drizzle-orm/d1`.
- Schema định nghĩa bằng Drizzle (`apps/api/src/db/schema.ts`) — là **nguồn chân lý (source of truth)** cho both migrations và kiểu TypeScript.
- Migration: `drizzle-kit generate` → file SQL trong `database/migrations` → áp dụng bằng `wrangler d1 migrations apply DB --local` / `--remote`.
- Giao dịch: dùng `db.batch([...])` cho các thao tác ghi nhiều bảng (đặt hàng, hoàn tồn).
- Truy vấn đọc: `db.select().from(products).where(...)` — tự động parameterized.

### 3.4.2. Workers KV (Cache)

- Binding: `env.CACHE`.
- Pattern: **cache-aside** (`get` → nếu null thì query D1 → `put(key, value, { expirationTtl: 60 })`).
- **Key convention (bắt buộc dùng xuyên suốt):**

| Key | Nội dung | TTL |
|-----|----------|-----|
| `categories:all` | Toàn bộ danh mục | 300s |
| `products:list:{page}:{limit}:{cat}:{q}:{sort}` | Trang danh sách sản phẩm | 60s |
| `product:{id}` | Chi tiết sản phẩm | 60s |
| `product:slug:{slug}` → id | Ánh xạ slug → id | 300s |
| `login:fail:{ip}` | Bộ đếm đăng nhập sai | 900s |

- Invalidate: khi admin thay đổi sản phẩm/danh mục, gọi `deleteProductCache(id, slug)` và `deleteCategoryCache()`. Với `products:list:*`, KV **không hỗ trợ xóa theo prefix**, nên dùng chiến lược **version key**: lưu `catalog:version` (tăng dần khi có thay đổi) và đưa vào cache key (`products:list:v{version}:...`). Khi version tăng → key cũ tự động không còn được đọc, TTL dọn dẹp dần. Đây là cách chuẩn để tránh phải liệt kê key.

### 3.4.3. Cloudflare R2 (File Storage)

- Binding: `env.BUCKET`; bucket `penstore-images`.
- Upload: `await env.BUCKET.put(key, file.stream(), { httpMetadata: { contentType: file.type } })`.
- Key format: `products/{crypto.randomUUID()}-{index}.{ext}` — tránh trùng và tránh ký tự đặc biệt.
- Public URL: `https://images.penstore.dev/{key}` (custom domain trỏ tới bucket) — lưu `image_key` trong DB, **không lưu URL cứng**, để sau này đổi domain chỉ cần đổi hàm `buildImageUrl(key)`.
- Bảo vệ upload: whitelist MIME `image/jpeg | image/png | image/webp`, giới hạn ≤ 2MB, tối đa 5 ảnh/sản phẩm, kiểm tra `role = admin`.
- Xóa ảnh: `BUCKET.delete(key)` khi admin xóa ảnh (chỉ xóa nếu ảnh không được sản phẩm khác dùng).

## 3.5. Phân chia trách nhiệm giữa các thành phần

| Thành phần | Trách nhiệm | **Không** làm |
|------------|-------------|---------------|
| React SPA (Pages) | UI, form, gọi API, lưu UI state, guard route theo role | Truy cập DB, chứa secret, tự tính `total_amount` cuối cùng |
| Hono Worker | Auth/RBAC, validate, nghiệp vụ, transaction, response format | Render HTML, lưu session lên đĩa |
| Drizzle + D1 | Lưu trữ quan hệ, ràng buộc, truy vấn, batch nguyên tử | Cache, lưu file nhị phân |
| Workers KV | Cache đọc nhiều, rate-limit counter | Dữ liệu cần consistency mạnh (đơn hàng, tồn kho) |
| R2 | Lưu ảnh sản phẩm | Lưu dữ liệu quan hệ, cache |
| `packages/shared` | Kiểu DTO, enum `OrderStatus`, hằng số dùng chung | Chứa logic gọi DB/API |

> **Nguyên tắc consistency:** Tồn kho và đơn hàng **luôn đọc/ghi trực tiếp từ D1**, không đọc từ KV. KV chỉ cache dữ liệu "có thể cũ vài giây" (danh sách, chi tiết sản phẩm, danh mục).

---

# 4. Thiết kế cơ sở dữ liệu

## 4.1. Tổng quan các bảng

| Bảng | Mục đích | Số bản ghi ước tính |
|------|----------|---------------------|
| `users` | Tài khoản khách/admin | < 100 |
| `categories` | Danh mục bút | ~ 8 |
| `products` | Sản phẩm | ~ 100 |
| `product_images` | Ảnh sản phẩm (R2 keys) | ~ 300 |
| `cart_items` | Giỏ hàng của user | ~ 200 |
| `orders` | Đơn hàng | ~ 500 |
| `order_items` | Chi tiết đơn (snapshot giá) | ~ 1.500 |

Quy ước chung: `id` kiểu `TEXT` (UUID do `crypto.randomUUID()` sinh ở tầng ứng dụng), thời gian `INTEGER` (Unix ms), tiền `INTEGER` (VNĐ), boolean dùng `INTEGER` 0/1.

## 4.2. Định nghĩa bảng chi tiết

### `users`

| Trường | Kiểu | Ràng buộc | Ghi chú |
|--------|------|-----------|---------|
| `id` | TEXT | **PK** | UUID |
| `email` | TEXT | **UNIQUE**, NOT NULL | Để lowercase khi lưu |
| `password_hash` | TEXT | NOT NULL | `pbkdf2$150000$salt$hash` |
| `full_name` | TEXT | NOT NULL | Họ tên |
| `phone` | TEXT | NULL | SĐT liên lạc |
| `role` | TEXT | NOT NULL, DEFAULT `'customer'`, CHECK IN ('customer','admin') | Phân quyền |
| `created_at` | INTEGER | NOT NULL | Unix ms |
| `updated_at` | INTEGER | NOT NULL | Unix ms |

### `categories`

| Trường | Kiểu | Ràng buộc | Ghi chú |
|--------|------|-----------|---------|
| `id` | TEXT | **PK** | UUID |
| `name` | TEXT | **UNIQUE**, NOT NULL | Tên hiển thị |
| `slug` | TEXT | **UNIQUE**, NOT NULL | Dùng trong URL |
| `description` | TEXT | NULL | |
| `created_at` | INTEGER | NOT NULL | Unix ms |

### `products`

| Trường | Kiểu | Ràng buộc | Ghi chú |
|--------|------|-----------|---------|
| `id` | TEXT | **PK** | UUID |
| `category_id` | TEXT | **FK** → `categories(id)` ON DELETE RESTRICT | Không xóa danh mục đang dùng |
| `name` | TEXT | NOT NULL | |
| `slug` | TEXT | **UNIQUE**, NOT NULL | Dùng trong URL chi tiết |
| `description` | TEXT | NULL | Mô tả ngắn |
| `price` | INTEGER | NOT NULL, CHECK (`price >= 0`) | VNĐ |
| `stock_quantity` | INTEGER | NOT NULL, DEFAULT 0, CHECK (`>= 0`) | Tồn kho |
| `image_key` | TEXT | NULL | R2 key của ảnh chính (denormalize để list nhanh) |
| `is_active` | INTEGER | NOT NULL, DEFAULT 1 | 1 = đang bán, 0 = nháp/đã xóa mềm |
| `created_at` | INTEGER | NOT NULL | |
| `updated_at` | INTEGER | NOT NULL | |

### `product_images`

| Trường | Kiểu | Ràng buộc | Ghi chú |
|--------|------|-----------|---------|
| `id` | TEXT | **PK** | UUID |
| `product_id` | TEXT | **FK** → `products(id)` ON DELETE CASCADE | |
| `image_key` | TEXT | NOT NULL | R2 key |
| `sort_order` | INTEGER | NOT NULL, DEFAULT 0 | 0 = ảnh chính |
| `created_at` | INTEGER | NOT NULL | |
| **UNIQUE** | (`product_id`, `image_key`) | | Tránh trùng ảnh |

### `cart_items`

| Trường | Kiểu | Ràng buộc | Ghi chú |
|--------|------|-----------|---------|
| `id` | TEXT | **PK** | UUID |
| `user_id` | TEXT | **FK** → `users(id)` ON DELETE CASCADE | Giỏ theo user (A1) |
| `product_id` | TEXT | **FK** → `products(id)` ON DELETE CASCADE | |
| `quantity` | INTEGER | NOT NULL, CHECK (`quantity > 0`) | |
| `created_at` | INTEGER | NOT NULL | |
| **UNIQUE** | (`user_id`, `product_id`) | | Mỗi sản phẩm 1 dòng/giỏ |

### `orders`

| Trường | Kiểu | Ràng buộc | Ghi chú |
|--------|------|-----------|---------|
| `id` | TEXT | **PK** | UUID |
| `user_id` | TEXT | **FK** → `users(id)` ON DELETE RESTRICT | Giữ lịch sử đơn |
| `status` | TEXT | NOT NULL, DEFAULT `'pending'`, CHECK IN ('pending','confirmed','shipping','completed','cancelled') | Xem state machine §2.4 |
| `recipient_name` | TEXT | NOT NULL | Người nhận |
| `recipient_phone` | TEXT | NOT NULL | SĐT nhận hàng |
| `shipping_address` | TEXT | NOT NULL | Địa chỉ |
| `note` | TEXT | NULL | Ghi chú |
| `total_amount` | INTEGER | NOT NULL, CHECK (`>= 0`) | Chốt lúc đặt hàng |
| `created_at` | INTEGER | NOT NULL | |
| `updated_at` | INTEGER | NOT NULL | |

### `order_items`

| Trường | Kiểu | Ràng buộc | Ghi chú |
|--------|------|-----------|---------|
| `id` | TEXT | **PK** | UUID |
| `order_id` | TEXT | **FK** → `orders(id)` ON DELETE CASCADE | |
| `product_id` | TEXT | **FK** → `products(id)` ON DELETE RESTRICT | Giữ tham chiếu lịch sử |
| `quantity` | INTEGER | NOT NULL, CHECK (`quantity > 0`) | |
| `unit_price` | INTEGER | NOT NULL | **Snapshot giá** tại thời điểm mua |

> **Không lưu** `product_name` trong `order_items` ở giai đoạn này; frontend join lấy tên từ `products`. Vì sản phẩm chỉ xóa mềm nên join vẫn trả về tên. Nếu sau này cần "tên lúc mua", chỉ cần thêm cột `product_name_snapshot` — không làm thay đổi API contract.

## 4.3. Quan hệ giữa các bảng (ERD)

```mermaid
erDiagram
    USERS ||--o{ CART_ITEMS : "sở hữu"
    USERS ||--o{ ORDERS : "đặt"
    CATEGORIES ||--o{ PRODUCTS : "chứa"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "có ảnh"
    PRODUCTS ||--o{ CART_ITEMS : "nằm trong giỏ"
    PRODUCTS ||--o{ ORDER_ITEMS : "được mua"
    ORDERS ||--|{ ORDER_ITEMS : "gồm"

    USERS {
        text id PK
        text email UK
        text password_hash
        text full_name
        text phone
        text role "customer|admin"
        integer created_at
        integer updated_at
    }
    CATEGORIES {
        text id PK
        text name UK
        text slug UK
        text description
        integer created_at
    }
    PRODUCTS {
        text id PK
        text category_id FK
        text name
        text slug UK
        text description
        integer price
        integer stock_quantity
        text image_key
        integer is_active
        integer created_at
        integer updated_at
    }
    PRODUCT_IMAGES {
        text id PK
        text product_id FK
        text image_key
        integer sort_order
        integer created_at
    }
    CART_ITEMS {
        text id PK
        text user_id FK
        text product_id FK
        integer quantity
        integer created_at
    }
    ORDERS {
        text id PK
        text user_id FK
        text status "pending|confirmed|shipping|completed|cancelled"
        text recipient_name
        text recipient_phone
        text shipping_address
        text note
        integer total_amount
        integer created_at
        integer updated_at
    }
    ORDER_ITEMS {
        text id PK
        text order_id FK
        text product_id FK
        integer quantity
        integer unit_price
    }
```

## 4.4. Index và ràng buộc

| Bảng | Index | Lý do |
|------|-------|-------|
| `users` | `UNIQUE(email)` | Đăng nhập, chống trùng |
| `categories` | `UNIQUE(name)`, `UNIQUE(slug)` | Tra cứu & URL |
| `products` | `UNIQUE(slug)` | URL chi tiết |
| `products` | `INDEX(category_id)` | Lọc theo danh mục |
| `products` | `INDEX(is_active, created_at)` | Trang danh sách mặc định |
| `products` | `INDEX(price)` | Sắp xếp/lọc giá |
| `product_images` | `UNIQUE(product_id, image_key)` | Chống trùng ảnh |
| `cart_items` | `UNIQUE(user_id, product_id)` | Cập nhật số lượng không tạo dòng trùng |
| `cart_items` | `INDEX(user_id)` | Lấy giỏ của user |
| `orders` | `INDEX(user_id, created_at)` | Lịch sử đơn của khách |
| `orders` | `INDEX(status, created_at)` | Admin lọc đơn cần xử lý |
| `order_items` | `INDEX(order_id)` | Lấy chi tiết đơn |

**Ràng buộc toàn vẹn:**
- Foreign key được bật trong D1/SQLite; `ON DELETE RESTRICT` ở `products.category_id`, `orders.user_id`, `order_items.product_id` để bảo vệ lịch sử.
- `CHECK` ở các cột số và enum trạng thái/vai trò (SQLite CHECK được Drizzle sinh ra trong migration).
- `stock_quantity >= 0` + kiểm tra trong code trước khi trừ → không bao giờ tồn âm.

> **Lưu ý concurrency:** D1 (SQLite) xử lý ghi tuần tự; với quy mô đồ án, `db.batch()` là đủ. Nếu sau này có nhiều người dùng mua cùng lúc một sản phẩm, có thể thêm khóa lạc quan (optimistic lock) bằng cột `version` — **không đưa vào giai đoạn này** để giữ thiết kế gọn.

---

# 5. Thiết kế API

## 5.1. Quy ước chung

- **Base path:** `/api/v1`
- **Response thành công:** `{ "success": true, "data": <T>, "message"?: string }`
- **Response lỗi:** `{ "success": false, "error": { "code": string, "message": string, "details"?: unknown } }`
- **Auth**: `public` (không cần đăng nhập) | `customer` (cần JWT, role customer hoặc admin) | `admin` (cần JWT + role admin).
- Mọi request `POST/PUT/PATCH` có body JSON trừ endpoint upload (multipart).

### Bảng mã lỗi chính

| Code | HTTP | Ý nghĩa |
|------|------|---------|
| `VALIDATION_ERROR` | 400 | Input không hợp lệ (Zod) |
| `UNAUTHORIZED` | 401 | Chưa đăng nhập / token hết hạn |
| `INVALID_CREDENTIALS` | 401 | Sai email hoặc mật khẩu |
| `FORBIDDEN` | 403 | Không đúng role |
| `NOT_FOUND` | 404 | Không tìm thấy tài nguyên |
| `EMAIL_EXISTS` | 409 | Email đã đăng ký |
| `SLUG_EXISTS` | 409 | Slug đã tồn tại |
| `OUT_OF_STOCK` | 409 | Tồn kho không đủ |
| `CATEGORY_IN_USE` | 409 | Xóa danh mục đang có sản phẩm |
| `INVALID_STATUS_TRANSITION` | 409 | Chuyển trạng thái đơn không hợp lệ |
| `TOO_MANY_ATTEMPTS` | 429 | Bị giới hạn đăng nhập |
| `INTERNAL_ERROR` | 500 | Lỗi hệ thống |

## 5.2. Danh sách endpoint

### 5.2.1. Health & Auth

| Method | Endpoint | Quyền | Chức năng |
|--------|----------|-------|-----------|
| GET | `/api/v1/health` | public | Kiểm tra Worker/D1/KV/R2 còn sống |
| POST | `/api/v1/auth/register` | public | Đăng ký tài khoản customer |
| POST | `/api/v1/auth/login` | public | Đăng nhập, set cookie JWT |
| POST | `/api/v1/auth/logout` | public | Xóa cookie session |
| GET | `/api/v1/auth/me` | customer | Lấy thông tin user hiện tại |

### 5.2.2. Sản phẩm & Danh mục (đọc)

| Method | Endpoint | Quyền | Chức năng |
|--------|----------|-------|-----------|
| GET | `/api/v1/products` | public | Danh sách sản phẩm (phân trang, lọc, tìm kiếm, sort) |
| GET | `/api/v1/products/:slug` | public | Chi tiết sản phẩm (kèm ảnh) |
| GET | `/api/v1/categories` | public | Danh sách danh mục kèm `productCount` |

**Query params của `GET /products`:** `page`, `limit`, `category` (slug), `q` (từ khóa), `sort` = `newest` \| `price_asc` \| `price_desc` \| `name`, `minPrice`, `maxPrice`.

### 5.2.3. Giỏ hàng & Đơn hàng (khách hàng)

| Method | Endpoint | Quyền | Chức năng |
|--------|----------|-------|-----------|
| GET | `/api/v1/cart` | customer | Xem giỏ + tạm tính |
| POST | `/api/v1/cart/items` | customer | Thêm item `{ productId, quantity }` |
| PUT | `/api/v1/cart/items/:productId` | customer | Đổi số lượng `{ quantity }` |
| DELETE | `/api/v1/cart/items/:productId` | customer | Xóa 1 item |
| DELETE | `/api/v1/cart` | customer | Xóa toàn giỏ |
| POST | `/api/v1/orders` | customer | Đặt hàng (chốt đơn COD) |
| GET | `/api/v1/orders` | customer | Lịch sử đơn của tôi (phân trang) |
| GET | `/api/v1/orders/:id` | customer | Chi tiết 1 đơn của tôi |

### 5.2.4. Quản trị (admin)

| Method | Endpoint | Quyền | Chức năng |
|--------|----------|-------|-----------|
| POST | `/api/v1/admin/categories` | admin | Tạo danh mục |
| PUT | `/api/v1/admin/categories/:id` | admin | Sửa danh mục |
| DELETE | `/api/v1/admin/categories/:id` | admin | Xóa danh mục (nếu không còn sản phẩm) |
| POST | `/api/v1/admin/products` | admin | Tạo sản phẩm |
| PUT | `/api/v1/admin/products/:id` | admin | Sửa sản phẩm (giá, tồn, mô tả, `is_active`...) |
| POST | `/api/v1/admin/products/:id/images` | admin | Gắn ảnh đã upload vào sản phẩm |
| DELETE | `/api/v1/admin/products/:id/images/:imageId` | admin | Xóa 1 ảnh |
| POST | `/api/v1/admin/uploads` | admin | Upload ảnh lên R2 (multipart) |
| GET | `/api/v1/admin/orders` | admin | Tất cả đơn (lọc `status`, phân trang) |
| GET | `/api/v1/admin/orders/:id` | admin | Chi tiết đơn + thông tin khách |
| PATCH | `/api/v1/admin/orders/:id/status` | admin | Đổi trạng thái `{ status }` |
| POST | `/api/v1/admin/orders/:id/restock` | admin | Hoàn tồn khi hủy đơn |
| GET | `/api/v1/admin/users` | admin | Danh sách khách hàng (chỉ đọc) |

## 5.3. Request & Response mẫu (đại diện)

### Đăng ký — `POST /api/v1/auth/register`

```json
// Request
{ "email": "khach@gmail.com", "password": "matkhau123", "fullName": "Nguyễn Văn A", "phone": "0912345678" }

// Response 201
{ "success": true, "data": { "id": "u_01", "email": "khach@gmail.com", "fullName": "Nguyễn Văn A", "role": "customer" }, "message": "Đăng ký thành công" }
```

### Đăng nhập — `POST /api/v1/auth/login`

```json
// Request
{ "email": "khach@gmail.com", "password": "matkhau123" }

// Response 200 (kèm header Set-Cookie: session=...; HttpOnly; Secure; SameSite=Lax)
{ "success": true, "data": { "id": "u_01", "email": "khach@gmail.com", "fullName": "Nguyễn Văn A", "role": "customer" } }
```

### Thêm vào giỏ — `POST /api/v1/cart/items`

```json
// Request
{ "productId": "p_01", "quantity": 2 }

// Response 200
{ "success": true, "data": { "items": [{ "productId": "p_01", "name": "Bút gel xanh", "price": 15000, "quantity": 2, "lineTotal": 30000 }], "subtotal": 30000 } }
```

### Đặt hàng — `POST /api/v1/orders`

```json
// Request
{
  "recipientName": "Nguyễn Văn A",
  "recipientPhone": "0912345678",
  "shippingAddress": "12 Nguyễn Du, TP. Thái Nguyên",
  "note": "Giao giờ hành chính"
}

// Response 201
{ "success": true, "data": { "id": "o_01", "status": "pending", "totalAmount": 30000, "createdAt": 1764489600000 } }
```

### Cập nhật trạng thái đơn — `PATCH /api/v1/admin/orders/o_01/status`

```json
// Request
{ "status": "confirmed" }

// Response 200
{ "success": true, "data": { "id": "o_01", "status": "confirmed", "updatedAt": 1764490000000 } }
```

### Upload ảnh — `POST /api/v1/admin/uploads`

```http
Content-Type: multipart/form-data
file: <binary webp, ≤ 2MB>
```

```json
// Response 201
{ "success": true, "data": { "key": "products/9f1c...-1.webp", "url": "https://images.penstore.dev/products/9f1c...-1.webp" } }
```

### Lỗi mẫu

```json
// 409 OUT_OF_STOCK
{ "success": false, "error": { "code": "OUT_OF_STOCK", "message": "Sản phẩm chỉ còn 1 cái trong kho" } }
```

## 5.4. Ma trận quyền tóm tắt

| Nhóm endpoint | public | customer | admin |
|---------------|:------:|:--------:|:-----:|
| Health, Auth (register/login/logout), Products, Categories (đọc) | ✅ | ✅ | ✅ |
| Cart, Orders của mình, `/auth/me` | ❌ | ✅ | ✅ |
| `/admin/*` | ❌ | ❌ | ✅ |

---

# 6. Thiết kế cấu trúc thư mục

Áp dụng **monorepo nhẹ** với npm workspaces: chia sẻ kiểu TypeScript giữa FE/BE qua `packages/shared`, vẫn giữ mỗi app độc lập.

```text
ban-but/
├── package.json                  # npm workspaces: apps/*, packages/*
├── tsconfig.base.json            # Cấu hình TS chung (strict: true)
├── .gitignore
├── README.md
│
├── apps/
│   ├── web/                      # FRONTEND — React + Vite + TS (deploy Pages)
│   │   ├── public/
│   │   ├── src/
│   │   │   ├── api/              # apiClient, typed calls theo shared DTO
│   │   │   ├── components/       # UI dùng lại (ProductCard, Header, ...)
│   │   │   ├── contexts/         # AuthContext, CartContext
│   │   │   ├── pages/            # Home, ProductDetail, Cart, Checkout, Orders,
│   │   │   │                     # Login, Register, admin/*
│   │   │   ├── hooks/            # useProducts, useCart, useAuth...
│   │   │   ├── types/            # re-export từ @penstore/shared
│   │   │   ├── utils/            # formatCurrency, buildImageUrl
│   │   │   ├── App.tsx
│   │   │   └── main.tsx
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── api/                      # BACKEND — Hono + TS (deploy Worker)
│       ├── src/
│       │   ├── index.ts          # Entrypoint: tạo Hono app, export default
│       │   ├── env.ts            # Kiểu Env (DB, CACHE, BUCKET, secrets)
│       │   ├── middleware/
│       │   │   ├── auth.ts       # JWT cookie verify, requireAuth, requireAdmin
│       │   │   ├── cors.ts
│       │   │   ├── error.ts      # onError → envelope thống nhất
│       │   │   └── validate.ts   # helper dùng Zod schema
│       │   ├── routes/
│       │   │   ├── auth.ts
│       │   │   ├── products.ts
│       │   │   ├── categories.ts
│       │   │   ├── cart.ts
│       │   │   ├── orders.ts
│       │   │   ├── admin.ts      # categories/products/orders/users
│       │   │   └── uploads.ts
│       │   ├── services/         # Logic nghiệp vụ (tách khỏi route)
│       │   │   ├── auth.service.ts
│       │   │   ├── product.service.ts
│       │   │   ├── cart.service.ts
│       │   │   ├── order.service.ts
│       │   │   └── upload.service.ts
│       │   ├── db/
│       │   │   ├── schema.ts     # Drizzle schema = nguồn chân lý
│       │   │   └── client.ts     # drizzle(env.DB)
│       │   ├── cache/
│       │   │   ├── keys.ts       # Hàm tạo key + version (§3.4.2)
│       │   │   └── product.cache.ts
│       │   ├── utils/
│       │   │   ├── password.ts   # PBKDF2 / verify (Web Crypto)
│       │   │   ├── jwt.ts        # sign / verify (Web Crypto)
│       │   │   ├── response.ts   # success() / fail()
│       │   │   └── image.ts      # buildImageUrl(key)
│       │   └── types.ts
│       ├── wrangler.toml         # bindings D1/KV/R2 + vars
│       ├── drizzle.config.ts
│       ├── worker-configuration.d.ts  # do `wrangler types` sinh
│       ├── tsconfig.json
│       └── package.json
│
├── packages/
│   └── shared/                   # DTO & enum dùng chung FE ↔ BE
│       ├── src/
│       │   ├── index.ts
│       │   ├── enums.ts          # OrderStatus, UserRole, SortOption
│       │   └── dto.ts            # ProductDTO, OrderDTO, ApiResponse<T>, ...
│       ├── tsconfig.json
│       └── package.json          # name: @penstore/shared
│
├── database/
│   ├── migrations/               # SQL do drizzle-kit generate (Commit vào git)
│   │   └── 0000_init.sql
│   └── seed/
│       ├── seed.ts               # Tạo admin + categories + ~20 sản phẩm mẫu
│       └── images/               # Ảnh mẫu dùng khi seed lên R2
│
├── docs/
│   ├── PROJECT_DESIGN.md         # ← Tài liệu này
│   ├── API.md                    # (Giai đoạn sau) chi tiết API + Postman/curl
│   └── DEPLOYMENT.md             # (Giai đoạn sau) hướng dẫn deploy & env
│
└── .github/                      # (Tùy chọn) CI: typecheck + test + deploy
```

### Ghi chú về cấu trúc

- **`packages/shared`** giúp tránh tình trạng frontend định nghĩa `status: 'pending' | ...` một kiểu, backend một kiểu khác — đúng với yêu cầu "nhất quán schema/API contract".
- **`services/`** tách logic khỏi `routes/` để route chỉ làm: validate → gọi service → trả response. Dễ unit-test.
- **`database/migrations`** được commit lên git; `wrangler d1 migrations apply` đọc trực tiếp thư mục này.
- `worker-configuration.d.ts` được sinh bởi `wrangler types` — **không sửa tay**.

---

# 7. Phương án bảo mật và triển khai Cloudflare

## 7.1. Bảo mật

| Mối lo ngại | Giải pháp | Ghi chú |
|-------------|-----------|---------|
| Mật khẩu lưu plaintext | PBKDF2-SHA256, 150.000 iterations, salt 16 bytes random, Web Crypto API | Không dùng `node:crypto` (tránh phụ thuộc Node) |
| Token bị đọc bởi JS | Cookie `HttpOnly; Secure; SameSite=Lax`, KHÔNG dùng localStorage | Chặn XSS đọc token |
| CSRF | `SameSite=Lax` + kiểm tra `Origin` header khớp `ALLOWED_ORIGIN` cho các request có cookie | Đủ cho SPA cùng site; không cần CSRF token riêng |
| SQL Injection | Drizzle parameterizes mọi query | Không concat SQL với input user |
| Input bẩn | Zod validate mọi body/query/params trước khi vào service | Trả `VALIDATION_ERROR` 400 |
| Leak thông tin tài khoản | Login trả cùng một lỗi cho sai email / sai mật khẩu | Chống user enumeration |
| Brute-force | KV counter `login:fail:{ip}` TTL 900s, ngưỡng 5 lần → 429 | Đơn giản, không dịch vụ ngoài |
| Phân quyền | Middleware `requireAuth` + `requireAdmin` áp trên từng route group | Mặc định deny; chỉ route public mới không qua middleware |
| Upload độc hại | Whitelist MIME, ≤ 2MB, key do UUID sinh ra (không dùng tên file gốc), role admin | Tránh path traversal & file lạ |
| Secret lộ | `JWT_SECRET` đặt qua `wrangler secret put`, không commit; CORS giới hạn origin | `.dev.vars` cho local, nằm trong `.gitignore` |
| Token cũ sau logout | Chấp nhận đến hết hạn 7 ngày (stateless JWT) | Đánh đổi có ý thức: đủ cho đồ án; nếu cần revoke ngay, thêm bảng `revoked_tokens` hoặc giảm TTL xuống 1 ngày + refresh token — **không làm ở giai đoạn này** |

## 7.2. Chiến lược môi trường

| Môi trường | Frontend | Backend | D1/KV/R2 |
|------------|----------|---------|----------|
| **Local** | `npm run dev` (Vite, `localhost:5173`) | `wrangler dev` (`localhost:8787`) | Miniflare local (file trong `.wrangler/`), seed bằng `wrangler d1 execute --local` |
| **Preview** | Pages preview deployment (mỗi PR) | Worker version (`wrangler versions upload`) | Dùng DB/KV/R2 **riêng** (preview) để không nhiễm production |
| **Production** | Pages custom domain `penstore.dev` | `api.penstore.dev` | D1 `penstore-db`, KV `PENSTORE_CACHE`, R2 `penstore-images` |

> **Quy tắc vàng:** local/preview/production dùng **ba bộ binding riêng**. Không bao giờ chạy seed hay migration `--remote` trên production khi đang test local.

## 7.3. Các bước triển khai (tóm tắt — thực hiện ở giai đoạn sau)

1. `wrangler login` → `wrangler d1 create penstore-db` → lấy `database_id`.
2. `wrangler kv namespace create PENSTORE_CACHE` → lấy `id`.
3. `wrangler r2 bucket create penstore-images` → gắn custom domain `images.penstore.dev`.
4. Điền các ID vào `apps/api/wrangler.toml`; `wrangler secret put JWT_SECRET`.
5. `wrangler d1 migrations apply DB --local` (dev) và `--remote` (production) — file SQL lấy từ `database/migrations`.
6. Chạy `database/seed/seed.ts`: tạo admin (email/mật khẩu lấy từ secret), 6–8 danh mục, ~20 sản phẩm + upload ảnh mẫu lên R2.
7. Deploy API: `wrangler deploy` (từ `apps/api`).
8. Deploy web: nối Pages với repo, build command `npm run build -w apps/web`, output `apps/web/dist`, set `VITE_API_URL`.
9. Cấu hình DNS: `penstore.dev` → Pages, `api.penstore.dev` → Worker, `images.penstore.dev` → R2.
10. `wrangler tail` để theo dõi log; kiểm tra `GET /api/v1/health`.

## 7.4. Rủi ro đã biết & hướng xử lý

| Rủi ro | Mức | Cách xử lý |
|--------|-----|------------|
| KV eventual consistency: cache cũ vài giây sau khi admin sửa | Thấp | Dùng version key (§3.4.2) + TTL ngắn 60s; nghiệp vụ nhạy (tồn, đơn) không cache |
| D1 giới hạn kích thước/request trên free plan | Thấp với quy mô này | Ảnh đưa hết lên R2, DB chỉ lưu key; phân trang tối đa 48 item |
| Cold start / limits của Workers | Thấp | Hono nhẹ, không dùng thư viện nặng; tránh npm package có native module |
| Quên invalidate cache sau khi sửa sản phẩm | Trung bình | Gọi tập trung `invalidateCatalog(env, productId, slug)` trong **mọi** service route admin; review code ở Giai đoạn 3 |
| Mất ảnh do xóa nhầm R2 key | Thấp | Chỉ xóa ảnh khi không còn `product_images` nào trỏ tới; cân nhắc giữ ảnh 30 ngày (tùy chọn) |

---

# 8. Tóm tắt quyết định kỹ thuật then chốt

| # | Quyết định | Lý do ngắn |
|---|-----------|------------|
| 1 | SPA tĩnh trên Pages + REST API trên Worker | Đơn giản nhất, đúng yêu cầu công nghệ |
| 2 | Auth = JWT trong cookie httpOnly + PBKDF2 (Web Crypto) | Stateless, không lưu session, tương thích Workers |
| 3 | Giỏ hàng gắn user, bắt buộc đăng nhập | Giảm scope, dễ test |
| 4 | COD duy nhất, không thanh toán online | Đúng phạm vi yêu cầu |
| 5 | Drizzle schema là nguồn chân lý; migration commit vào git | Tránh drift DB |
| 6 | D1 batch cho đặt hàng & hoàn tồn | Nguyên tử, consistency mạnh |
| 7 | KV cache-aside + **version key** | Vì KV không xóa theo prefix |
| 8 | R2 lưu key trong DB, build URL khi đọc | Đổi domain không phải migrate |
| 9 | Snapshot `unit_price` trong `order_items` | Lịch sử đơn không đổi khi giá thay đổi |
| 10 | `packages/shared` chia sẻ DTO/enum | FE/BE cùng một contract |
| 11 | 3 môi trường với binding riêng | Tránh nhiễm dữ liệu production |
| 12 | Không SSR, không AI, không payments, không FTS5 | Giữ đồ án vừa sức, đúng phạm vi |

---

> **Kết thúc Giai đoạn 1.** Tài liệu này đã đủ rõ để triển khai Giai đoạn 2 (khởi tạo monorepo, cài đặt dependencies, tạo Drizzle schema/migration đầu tiên, seed data).  
> **Dừng lại và chờ xác nhận trước khi tiếp tục.**
