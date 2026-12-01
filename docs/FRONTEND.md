# PenStore — Tài liệu Frontend (Giai đoạn 4)

Stack: React 19 + Vite 8 + TypeScript + React Router 7 + TanStack Query 5 + Zustand 5 + Tailwind CSS 4.  
Frontend **dùng dữ liệu thật từ API** (`VITE_API_URL`), không có dữ liệu giả cho sản phẩm/đơn hàng.

---

## 1. Cấu trúc thư mục

```text
frontend/src/
├── api/          # client.ts (fetch + envelope), query.ts (query string)
├── services/     # auth, catalog, cart, order, user, admin (gọi API)
├── hooks/        # useAuth, useCart, useCatalog, useOrders, useUsers, useAdminCatalog
├── stores/       # auth.store, cart.store, toast.store (Zustand)
├── components/
│   ├── ui/       # Button, Field, States, Modal, Pagination, ToastHost, Icons, ProductImage
│   ├── layout/   # Header, Footer, CustomerLayout, AdminLayout
│   ├── product/  # ProductCard, ProductGrid, ProductFilters
│   ├── cart/     # CartItemRow
│   └── order/    # StatusBadge, OrderCard
├── guards/       # RequireAuth, RequireAdmin
├── pages/        # các trang khách hàng
├── pages/admin/  # Dashboard, Products, ProductForm, Categories, Orders, Users
├── types/        # DTO mở rộng (ProductDetailDTO, OrderDetailDTO, ...)
├── utils/        # format, errors, validation
├── App.tsx       # định nghĩa toàn bộ route
└── main.tsx      # QueryClient + BrowserRouter + ToastHost
```

---

## 2. Routes

| Nhóm | Route |
|------|-------|
| Public | `/`, `/products`, `/products/:slug`, `/search`, `/login`, `/register` |
| Customer (`RequireAuth`) | `/cart`, `/checkout`, `/checkout/success/:id`, `/account`, `/orders`, `/orders/:id` |
| Admin (`RequireAdmin`) | `/admin`, `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/categories`, `/admin/orders`, `/admin/users` |
| Khác | `*` → 404 |

`RequireAuth` đợi bootstrap `/auth/me` xong mới quyết định; nếu chưa đăng nhập → `/login` kèm `state.from` để quay lại sau. `RequireAdmin` chuyển về `/` nếu role không phải admin.

---

## 3. Quản lý state

| State | Công cụ | Vai trò |
|-------|---------|---------|
| Server state | TanStack Query | products, categories, cart, orders, users; invalidate sau mutation |
| Auth | Zustand `auth.store` | `user`, `status` (`loading`/`authenticated`/`guest`) |
| Cart badge | Zustand `cart.store` | mirror giỏ từ API để header cập nhật tức thì |
| Toast | Zustand `toast.store` | thông báo success/error, tự ẩn sau 4s |

Cookie JWT do trình duyệt giữ (`httpOnly`), frontend **không** lưu token trong localStorage. Mọi request dùng `credentials: 'include'`.

---

## 4. Chức năng đã nối API

- **Sản phẩm:** danh sách phân trang, tìm kiếm, lọc category/khoảng giá, sort, chi tiết + gallery; thêm vào giỏ (chuyển login nếu chưa đăng nhập).
- **Giỏ hàng:** tăng/giảm, xóa từng item, xóa toàn bộ (modal xác nhận), tạm tính/tổng tiền.
- **Checkout:** form validate, `Idempotency-Key` cố định bằng `crypto.randomUUID()` trong suốt vòng đời form, đặt hàng COD, trang kết quả tải đơn thật.
- **Đơn hàng khách:** lịch sử + lọc trạng thái, chi tiết, hủy đơn (modal xác nhận) → hoàn tồn.
- **Tài khoản:** xem thông tin, cập nhật `fullName`/`phone`, đăng xuất.
- **Admin:** dashboard thống kê; CRUD sản phẩm (kèm upload/xóa ảnh R2, chỉnh tồn nhanh); CRUD danh mục; đơn hàng (xem chi tiết, đổi trạng thái theo state machine, hoàn tồn); người dùng (sửa quyền, khóa/mở khóa).
- **UI/UX:** loading/empty/error state, toast, confirm modal, form validation, responsive (grid/tables cuộn ngang, menu mobile).

---

## 5. Kiểm tra

```bash
npm run typecheck -w @penstore/web
npm run build -w @penstore/web

# Cần API :8787 + Web :5174 đang chạy
node scripts/ui-smoke.mjs
```

`scripts/ui-smoke.mjs` dùng Chrome headless qua CDP (không thêm dependency) để kiểm tra 15 tình huống:
render dữ liệu thật, đăng nhập, thêm giỏ, tăng số lượng, checkout, kết quả đặt hàng, đăng nhập admin, dashboard, trang admin, responsive mobile (không tràn ngang, nút menu hiển thị).

> Cổng 5173 có thể bị dự án khác dùng: đặt `PENSTORE_WEB_PORT=5174` trước khi `npm run dev:web`.
