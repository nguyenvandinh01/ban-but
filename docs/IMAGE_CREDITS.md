# Nguồn ảnh sản phẩm & ghi công bản quyền

Ảnh được **tải về từ Wikimedia Commons** (giấy phép CC/CC0), sau đó upload thật lên **Cloudflare R2** qua API admin và lưu `image_key` trong D1. Không hotlink, không dùng ảnh giả. Đây là ảnh **đại diện theo nhóm sản phẩm**, không phải ảnh catalogue chính xác từng mã hàng.

Script: `scripts/add-product-images.mjs` (`TARGET=local` cho local, mặc định production).

| Sản phẩm | File Wikimedia Commons | Tác giả | Giấy phép | Link |
|----------|------------------------|---------|-----------|------|
| seed_prod_01 · Bút bi TL-026 | Paper Mate Reynolds 045 Ballpoint pen 0.5mm (4).jpg | Ryse93 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Paper_Mate_Reynolds_045_Ballpoint_pen_0.5mm_(4).jpg |
| seed_prod_02 · Bút bi Pilot Super Grip | Parker Frontier Ball-point Pen.jpg | Zain Danish | CC BY-SA 3.0 / GFDL | https://commons.wikimedia.org/wiki/File:Parker_Frontier_Ball-point_Pen.jpg |
| seed_prod_03 · Bút gel Uni-ball Signo | Gel pen versus ballpoint pen.jpg | Intellectualrunoff | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Gel_pen_versus_ballpoint_pen.jpg |
| seed_prod_04 · Bút gel Sakura Gelly Roll | Pilot Dr. Grip Gel Pen.JPG | Donmike10 | Public domain | https://commons.wikimedia.org/wiki/File:Pilot_Dr._Grip_Gel_Pen.JPG |
| seed_prod_05 · Bút gel M&G xanh dương | Moonman M2 pen.jpg | Kevin J Morgan | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Moonman_M2_pen.jpg |
| seed_prod_06 · Bút dạ Stabilo Boss đỏ | STABILO BOSS Original1.jpg | Schwan-STABILO | CC BY-SA 3.0 / GFDL | https://commons.wikimedia.org/wiki/File:STABILO_BOSS_Original1.jpg |
| seed_prod_07 · Bút dạ fluorescent vàng | (ảnh dùng lại như trên) | — | CC BY 2.0 | như trên |
| seed_prod_08 · Bút máy Parker Jotter | Parker Vector Stainless Steel Ballpoint Pen.jpg | Kevin Brown | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Parker_Vector_Stainless_Steel_Ballpoint_Pen.jpg |
| seed_prod_09 · Bút máy Lamy Safari đen | Fountain pen.jpg | Thamizhpparithi Maari | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Fountain_pen.jpg |
| seed_prod_10 · Bộ sưu tập bút cổ điển | A green Hero 329 Fountain Pen.jpg | Vee Satayamas | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:A_green_Hero_329_Fountain_Pen.jpg |
| seed_prod_11 · Ruột bút gel dự phòng | Tip of a ballpoint pen.jpg | pandakekok9 | CC0 1.0 | https://commons.wikimedia.org/wiki/File:Tip_of_a_ballpoint_pen.jpg |
| seed_prod_12 · Hộp đựng bút da PU | Origami pencil pen holder.jpg | Subinthottil | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Origami_pencil_pen_holder.jpg |
| Hero banner (trang chủ) | Writing a letter.jpg | Petar Milošević | CC BY-SA | https://commons.wikimedia.org/wiki/File:Writing_a_letter.jpg |

**Lưu ý giấy phép:** CC BY-SA yêu cầu ghi công và chia sẻ ảnh phát sinh với cùng giấy phép nếu chỉnh sửa. Ảnh được dùng nguyên bản (chỉ resize qua `?width=800` khi tải), không chỉnh sửa nội dung. Nếu thay thế bằng ảnh thật của cửa hàng, cập nhật bảng này.
