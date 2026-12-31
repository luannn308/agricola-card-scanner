# Agricola Card Scanner (POC)

Ứng dụng web độc lập (Client-side 100%, **không gọi Cloud AI**) thử nghiệm quét nhanh **1 đến 7+ lá bài Agricola Revised Edition trong cùng một lượt** bằng camera điện thoại hoặc ảnh chụp để tra cứu bản dịch tiếng Việt ngay lập tức.

## Kiến trúc kỹ thuật tối ưu tốc độ

1. **OCR cục bộ trên trình duyệt (Web Worker + ONNX Runtime Web):**
   - Dùng `ppu-paddle-ocr/web` (`PP-OCRv6 Tiny` ~6 MB mặc định + `cross-line` batching, có thể chuyển sang `PP-OCRv5 EN INT8` hoặc `PP-OCRv5 EN FP32` ngay trong mục `?`).
   - Tự động tận dụng **WebGPU** (nếu trình duyệt hỗ trợ) và dự phòng về **WASM SIMD** nội bộ (`/ort/*.wasm`), không phụ thuộc mạng hay API trả phí.
   - Tải model 1 lần duy nhất và lưu bền vững vào `CacheStorage` của trình duyệt để chạy **100% offline** ở những lần mở sau.

## Kết quả benchmark thực tế (100% Offline trên trình duyệt)

| Bài kiểm thử (ảnh chụp bài thật có bọc sleeve) | Model | Thời gian OCR | Độ chính xác |
| :--- | :--- | :---: | :---: |
| Cột 7 lá xếp dọc (`A110` → `A107`) | `PP-OCRv6 Tiny` (mặc định) | **916 ms** | **7 / 7 lá (100%)** |
| Ảnh toàn cảnh 3 cột (18 lá cùng lúc) | `PP-OCRv6 Tiny` (mặc định) | **3177 ms** | **16 / 18 lá (89%)** |
| Cột 7 lá xếp dọc (`A110` → `A107`) | `PP-OCRv5 EN INT8` | 2305 ms | **7 / 7 lá (100%)** |
2. **Nhận diện 2 lớp (Dual-Signal Matching):**
   - **Lớp 1 — Mã lá bài (`[A-E]\d{3}`, VD `A095`, `A110`):** Trích xuất bằng luật chuẩn hóa ký tự hay nhầm của OCR (`O→0`, `I/l→1`, `S→5`, `B→8`) có khóa chống nhận nhầm chữ tiếng Anh thường (`Also`, `Area`).
   - **Lớp 2 — Dự phòng từ Tên tiếng Anh (Fuzzy Match qua `Fuse.js`):** Nếu mã bài góc phải bị tối/lóa bọc sleeve, hệ thống đọc dòng tên tiếng Anh cỡ lớn bên dưới rồi suy ngược ra đúng mã bài.
   - **Hỗ trợ quét cả bộ bài thật ngoài bộ data mẫu:** Nếu camera quét trúng mã hợp lệ (VD `A055`) chưa có trong 23 lá dữ liệu mẫu, ứng dụng vẫn báo nhận diện thành công mã đó để dễ kiểm thử với bộ bài vật lý đầy đủ.
3. **Giao diện 3 màn hình theo luồng Draft Agricola:**
   - `SCAN`: Khung camera 1 chạm chụp nét nhiều lá, chế độ tự gom thẻ liên tục, nút tải ảnh test từ thư viện, bật/tắt flash và hộp xem trực quan vùng OCR + thời gian chạy (`ms`).
   - `Chi tiết lá bài (1 / 7)`: Lướt trái/phải hoặc bấm `<` `>` xem bản dịch tiếng Việt của cả 7 lá vừa quét và bấm `+ Add to Your Deck`.
   - `Your Deck` & `Nhập mã`: Quản lý bộ bài đang giữ trong ván (lưu `localStorage`) và bàn phím nhập nhanh mã bài làm fallback tức thì.

## Chạy thử local

```bash
npm install
npm run dev
```

Chạy kiểm thử & build:

```bash
npm test
npm run lint
npm run build
```

## Lưu ý khi test bằng Camera trên điện thoại thật

Trình duyệt di động (iOS Safari, Android Chrome) **bắt buộc HTTPS** mới cấp quyền `getUserMedia` (Camera):
- Cách nhanh nhất: Deploy repo này lên **Vercel / Netlify** (0 cấu hình — Vite build mặc định `dist`).
- Hoặc mở tunnel HTTPS tạm từ máy local: `npx cloudflared tunnel --url http://localhost:5173`.
- Ngoài ra, nút **Tải ảnh test** trên màn hình `SCAN` hoạt động ngay cả trên HTTP hoặc máy tính không có camera.

## Nạp dữ liệu bản dịch đầy đủ

Cập nhật mảng `AGRICOLA_CARDS` trong [`src/data/agricolaCards.ts`](src/data/agricolaCards.ts) theo cấu trúc `AgricolaCard` (`code`, `deck`, `category`, `nameEn`, `nameVi`, `costVi`, `effectVi`, `effectEn`).
