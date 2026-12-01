# REPORT_NOTES.md — Ghi chú Báo cáo Mini Project PenStore

> Tài liệu này ghi lại trạng thái xác minh thông tin trong báo cáo:  
> **Đã xác minh / Chưa xác minh / Cần bổ sung thủ công**.

---

## 1. Thông tin đã xác minh từ Source Code

| Thông tin | Nguồn | Giá trị |
|-----------|-------|---------|
| Tên dự án | README.md | PenStore |
| Loại dự án | README.md | Website TMĐT bán bút trực tuyến |
| Frontend URL (production) | README.md | `https://penstore.pages.dev/` |
| Backend API URL (production) | README.md | `https://penstore-api-production.zoro9x9x9x.workers.dev/api/v1` |
| Frontend framework | frontend/package.json | React 19 + Vite 8 + TypeScript |
| State management | frontend/package.json | Zustand 5 |
| Data fetching | frontend/package.json | TanStack Query 5 |
| Routing | frontend/package.json | React Router 7 |
| CSS | frontend/package.json | Tailwind CSS 4 |
| Backend framework | backend/package.json | HonoJS 4 |
| ORM | backend/package.json | Drizzle ORM 0.45 |
| Validation | backend/package.json | Zod |
| Deployment tool | backend/package.json | Wrangler 4.169.1 |
| D1 Database ID | backend/wrangler.jsonc | `7f069be2-2642-4283-9ac9-e7daa358ace5` |
| D1 Database name | backend/wrangler.jsonc | `penstore-db` |
| D1 Region | backend/wrangler.jsonc | APAC |
| KV Namespace ID | backend/wrangler.jsonc | `a034303e07e441ec87a675bebe5e937d` |
| KV Namespace name | backend/wrangler.jsonc | `penstore-kv` |
| R2 Bucket name | backend/wrangler.jsonc | `penstore-images` |
| Số bảng CSDL | backend/src/db/schema.ts | 8 bảng |
| Số tuyến API | backend/src/index.ts + routes/ | 40+ endpoints |
| Số tuyến frontend | frontend/src/App.tsx | 17 routes |
| Số danh mục mẫu | database/seed/seed.ts | 6 danh mục |
| Số sản phẩm mẫu | database/seed/seed.ts | 12 sản phẩm |
| Số unit test local | docs/TESTING.md | 131 tests PASS |
| Số integration test production | docs/TESTING.md | 24 tests PASS |
| Số user production | docs/TESTING.md | 2 users |
| Số đơn hàng production | docs/TESTING.md | 1 test order |
| Hash mật khẩu | backend/src/services/auth.service.ts | PBKDF2 100,000 vòng lặp |
| Cookie auth | backend/src/services/auth.service.ts | SameSite=None; Secure (cross-site) |
| Phương thức thanh toán | backend/src/db/schema.ts (enum) | COD (Cash on Delivery) |

---

## 2. Thông tin xác minh từ Cloudflare Documentation (web search)

| Thông tin | Nguồn | Giá trị |
|-----------|-------|---------|
| Workers free tier request/day | Cloudflare docs | 100.000 requests/ngày |
| Workers CPU time | Cloudflare docs | 10ms/request (free), 30ms (paid) |
| D1 free tier row reads | Cloudflare docs | 5 triệu row reads/ngày |
| D1 free tier row writes | Cloudflare docs | 100.000 row writes/ngày |
| D1 free tier storage | Cloudflare docs | 5GB |
| KV free tier reads | Cloudflare docs | 100.000 reads/ngày |
| KV free tier writes | Cloudflare docs | 1.000 writes/ngày |
| R2 free tier storage | Cloudflare docs | 10GB/tháng |
| R2 egress cost | Cloudflare docs | \$0 (miễn phí egress) |
| Pages free tier | Cloudflare docs | Unlimited static requests |
| Cloudflare network PoPs | Cloudflare website | 300+ thành phố, 100+ quốc gia |

---

## 3. Thông tin chưa xác minh — CẦN BỔ SUNG THỦ CÔNG

### 3.1. Thông tin nhóm (không có trong source code)

| Trường | Trạng thái |
|--------|------------|
| Tên trường đại học | **CẦN BỔ SUNG** |
| Tên khoa | **CẦN BỔ SUNG** |
| Tên môn học | **CẦN BỔ SUNG** |
| Họ và tên giảng viên hướng dẫn | **CẦN BỔ SUNG** |
| Danh sách thành viên nhóm | **CẦN BỔ SUNG** |
| MSSV các thành viên | **CẦN BỔ SUNG** |
| Lớp / Khóa | **CẦN BỔ SUNG** |
| Địa điểm nộp báo cáo | **CẦN BỔ SUNG** |

### 3.2. Ảnh màn hình Cloudflare Dashboard (cần tài khoản Cloudflare)

Các ảnh sau **chưa được chụp** do không có thông tin đăng nhập tài khoản Cloudflare. Trong báo cáo có placeholder (khung đứt nét màu cam) ở các vị trí này:

| Hình | Nội dung cần chụp |
|------|-------------------|
| Hình 2.1 | Cloudflare Dashboard → trang chủ sau đăng nhập, hiển thị tổng quan tài khoản |
| Hình 2.2 | Cloudflare Dashboard → D1 SQL Database, danh sách database, penstore-db |
| Hình 2.3 | Cloudflare Dashboard → Workers KV, namespace penstore-kv |
| Hình 5.1 | Workers & Pages → penstore-api-production Worker (binding D1, KV, R2) |
| Hình 5.2 | R2 Object Storage → bucket penstore-images, danh sách ảnh sản phẩm |
| Hình 5.3 | Workers → Deployment history / Metrics |
| Hình 5.4 | Pages → penstore.pages.dev, deployment history, domains |
| Hình 5.5 | D1 → penstore-db → Data Explorer, bảng users/products |

**Hướng dẫn chụp:**
1. Đăng nhập tại [https://dash.cloudflare.com](https://dash.cloudflare.com)
2. Chọn tài khoản chứa dự án PenStore
3. Chụp từng mục theo bảng trên
4. Lưu vào `d:\ban-but\report_assets\` với tên `fig_2_1_dashboard.png`, `fig_2_2_d1.png`, v.v.
5. Thay thế placeholder trong DOCX bằng ảnh thực

---

## 4. Ảnh giao diện website đã xác minh

Các ảnh sau đã được chụp từ production site `https://penstore.pages.dev/` bằng Chrome headless:

| File | Nội dung |
|------|----------|
| `fig_6_1_home.png` | Trang chủ — hero section + danh sách sản phẩm |
| `fig_6_2_products.png` | Trang danh sách sản phẩm |
| `fig_6_3_search.png` | Tìm kiếm sản phẩm |
| `fig_6_4_detail.png` | Trang chi tiết sản phẩm |
| `fig_6_5_cart.png` | Giỏ hàng |
| `fig_6_6_checkout.png` | Trang đặt hàng |
| `fig_6_7_register.png` | Đăng ký tài khoản |
| `fig_6_8_login.png` | Đăng nhập |
| `fig_6_9_account.png` | Quản lý tài khoản |
| `fig_6_10_orders.png` | Lịch sử đơn hàng |
| `fig_6_11_admin_products.png` | Admin — Quản lý sản phẩm |
| `fig_6_12_admin_add_product.png` | Admin — Thêm sản phẩm mới |
| `fig_6_13_admin_categories.png` | Admin — Quản lý danh mục |
| `fig_6_14_admin_orders.png` | Admin — Quản lý đơn hàng |
| `fig_6_15_admin_upload.png` | Admin — Upload hình ảnh |
| `fig_6_16_admin_users.png` | Admin — Quản lý người dùng |

---

## 5. Sơ đồ Mermaid đã render

| File | Nội dung |
|------|----------|
| `fig_1_1_usecase.png` | Use Case Diagram |
| `fig_1_2_architecture.png` | Sơ đồ kiến trúc tổng thể |
| `fig_1_3_dfd.png` | Data Flow Diagram |
| `fig_1_4_order_activity.png` | Sơ đồ hoạt động đặt hàng |
| `fig_1_5_product_activity.png` | Sơ đồ hoạt động quản lý sản phẩm |
| `fig_1_6_erd.png` | ERD — 8 bảng cơ sở dữ liệu |
| `fig_4_1_gantt.png` | Gantt chart tiến độ dự án |
| `fig_5_7_integration.png` | Sequence diagram tích hợp |

---

## 6. File đầu ra báo cáo

| File | Vị trí | Trạng thái |
|------|--------|------------|
| DOCX | `d:\ban-but\Bao_Cao_Mini_Project_PenStore.docx` | ✅ Đã tạo |
| PDF | `d:\ban-but\Bao_Cao_Mini_Project_PenStore.pdf` | ✅ Đã xuất |
| Assets | `d:\ban-but\report_assets\` | ✅ 24 PNG |
| Notes | `d:\ban-but\docs\REPORT_NOTES.md` | ✅ File này |

---

## 7. Các vấn đề đã phát hiện và xử lý trong dự án

| Vấn đề | Mô tả | Xử lý |
|--------|-------|-------|
| Bug PBKDF2 iterations | Ban đầu hash mật khẩu với 150.000 vòng; production thực tế là 100.000 | Đã fix và ghi nhận trong báo cáo |
| Cookie SameSite | Frontend (pages.dev) và Backend (workers.dev) khác origin → cần `SameSite=None;Secure` | Đã fix và ghi nhận |
| Hạn chế Workers free tier | CPU 10ms/request → không phù hợp tác vụ nặng | Ghi nhận là hạn chế trong báo cáo |

---

*Tài liệu này được tạo tự động dựa trên phân tích source code thực tế của dự án PenStore.*  
*Cập nhật lần cuối: Tháng 11/2026*
