# PenStore — Tài liệu Tích hợp & Kiểm thử (Giai đoạn 5)

Mục tiêu: chứng minh toàn bộ website chạy bằng **dữ liệu thật từ D1, KV, R2**, frontend và backend nhất quán, không dùng mock cho nghiệp vụ.

---

## 1. Cấu hình kết nối

| Hạng mục | Cấu hình | File |
|----------|----------|------|
| API Base URL | `VITE_API_URL=http://localhost:8787/api/v1` (project fallback nếu thiếu env) | `frontend/.env.local`, `frontend/src/api/client.ts` |
| Fetch service | `apiGet/apiPost/apiPut/apiPatch/apiDelete/apiPostWithHeaders/apiUpload`, `credentials: 'include'` | `frontend/src/api/client.ts` |
| Chuẩn hóa lỗi | `ApiClientError { code, message, status }`; chuẩn hóa cả lỗi network/JSON; handler 401 tập trung | `api/client.ts`, `utils/errors.ts` |
| TanStack Query | retry thông minh (không retry 4xx, retry tối đa 2 lần lỗi 5xx/network), `staleTime`, invalidate sau mutation | `frontend/src/main.tsx` |
| Session | Cookie `HttpOnly` do backend đặt; bootstrap `GET /auth/me`; **không dùng localStorage/sessionStorage/document.cookie** | `hooks/useAuth.ts`, `guards/*` |

Kiểm tra bằng grep: không có `localStorage`, `sessionStorage` hay `document.cookie` trong `frontend/src`.

---

## 2. Luồng nghiệp vụ đã kiểm thử

### A. API (`npm run test:smoke -w @penstore/api`) — **64/64 đạt**

| # | Luồng | Kết quả |
|---|-------|---------|
| 1 | Health D1 + KV + R2 | ✅ |
| 2 | Danh sách sản phẩm: phân trang, tìm kiếm, lọc danh mục, lọc giá, sort | ✅ |
| 3 | Chi tiết sản phẩm theo slug; 404 sản phẩm không tồn tại | ✅ |
| 4 | Danh mục list/detail kèm `productCount` | ✅ |
| 5 | Validation Zod (email, mật khẩu, page/limit) | ✅ |
| 6 | Đăng ký, trùng email 409, sai mật khẩu 401, đăng nhập, `/auth/me` | ✅ |
| 7 | RBAC: customer gọi admin → 403; chưa đăng nhập → 401 | ✅ |
| 8 | Admin CRUD danh mục/sản phẩm; slug trùng → 409; danh mục đang dùng → 409 | ✅ |
| 9 | Upload ảnh R2, gắn/xóa ảnh, chặn file không phải ảnh | ✅ |
| 10 | Giỏ hàng: thêm, vượt tồn → 409, đổi số lượng, xóa, clear | ✅ |
| 11 | **Đặt hàng COD**: backend tự tính tổng, trừ tồn, xóa giỏ, ghi idempotency | ✅ |
| 12 | **Chống trùng đơn**: gửi lại cùng `Idempotency-Key` → 200, cùng `order.id`, không trừ tồn lần 2 | ✅ |
| 13 | Lịch sử/chi tiết đơn; customer không xem đơn người khác | ✅ |
| 14 | State machine đơn + chuyển sai luồng → 409 | ✅ |
| 15 | **Hủy đơn + hoàn tồn**; hoàn tồn trùng → 409; chặn hoàn tồn đơn completed | ✅ |
| 16 | Khóa/mở khóa user; tài khoản bị khóa → 403; chặn tự khóa | ✅ |
| 17 | Cache invalidation: sửa giá/tồn xong detail trả giá mới | ✅ |
| 18 | Xóa mềm sản phẩm → không còn công khai | ✅ |
| 19 | Đăng xuất | ✅ |

### B. UI/Integration (`node scripts/ui-smoke.mjs`, Chrome headless qua CDP) — **22/22 đạt**

| # | Luồng | Kết quả |
|---|-------|---------|
| 1 | Render danh sách sản phẩm từ D1 (không phải mock) | ✅ |
| 2 | Tải lại trang vẫn lấy dữ liệu từ API | ✅ |
| 3 | Đăng nhập → `/account`; thông tin user thật | ✅ |
| 4 | **Tải lại trang vẫn giữ session** (cookie httpOnly) | ✅ |
| 5 | **Customer bị chặn khỏi `/admin`** (RBAC) | ✅ |
| 6 | Thêm vào giỏ, hiển thị tổng tiền thật | ✅ |
| 7 | Tăng số lượng → tạm tính cập nhật | ✅ |
| 8 | Đặt hàng COD → trang kết quả, tải lại vẫn thấy đơn thật | ✅ |
| 9 | Admin đăng nhập → dashboard số liệu thật | ✅ |
| 10 | Trang admin hiển thị sản phẩm/đơn thật | ✅ |
| 11 | **Upload ảnh lên R2 qua giao diện admin**; URL ảnh local (`GET /images/*`) trả `200 image/png` từ object thật | ✅ |
| 12 | **API không hoạt động** → error state + nút "Thử lại" | ✅ |
| 13 | Bấm "Thử lại" khi API online → dữ liệu phục hồi | ✅ |
| 14 | Responsive mobile 390px: không tràn ngang, menu mobile hiển thị | ✅ |

> Script dùng `Fetch.failRequest` của CDP để mô phỏng API down mà không cần dừng server. Credentials đọc từ `backend/.dev.vars`, không hardcode.

---

## 3. Đồng bộ dữ liệu & cache

- Sau đặt/hủy/đổi trạng thái/hoàn tồn: `useSalesInvalidation()` làm mới `cart`, `orders`, `order`, `products`, `product`.
- Backend `invalidateCatalog()` tăng `catalog:version` (KV) và xóa `product:{id}` / `product:slug:{slug}`; mọi cache key cũ tự vô hiệu.
- Giỏ hàng trong Zustand chỉ là mirror của API; mọi thao tác gọi backend, backend kiểm tra tồn và tính tiền.

---

## 4. Chạy lại kiểm thử

```bash
# Terminal 1
npm run dev:api                    # :8787
# Terminal 2
$env:PENSTORE_WEB_PORT='5174'; npm run dev:web   # :5174

npm run typecheck
npm run build
npm run test:smoke -w @penstore/api
node scripts/ui-smoke.mjs
```

> Nếu cổng 5173 đang bị dự án khác dùng, luôn đặt `PENSTORE_WEB_PORT=5174` như trên.
> Dữ liệu local được reset về trạng thái seed sạch sau khi chạy kiểm thử.
