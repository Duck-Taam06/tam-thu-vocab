# Tam-Thu-vocab — Ứng dụng Học Từ Vựng Tiếng Trung

Ứng dụng web học từ vựng tiếng Trung tối giản (lấy cảm hứng từ Quizlet) với các tính năng:
- **Lật thẻ (Flashcard):** Hỗ trợ phím `Space`, `←`/`→`, phát âm chuẩn `zh-CN`, tự động phát âm khi lật, xáo trộn, đánh dấu Đã thuộc/Chưa thuộc.
- **Trắc nghiệm 4 đáp án:** 3 chế độ hỏi, tự động lặp lại câu sai sau 3–5 câu cho đến khi thuộc.
- **Thêm từ vựng:** Nhập tay có gợi ý Pinyin tự động (HSK) hoặc nhập hàng loạt từ file Word (`.docx`) kèm tự sinh Pinyin bằng `pinyin-pro` và tự tách bộ nếu vượt quá 50 từ.
- **Lưu trữ linh hoạt:** Đồng bộ thời gian thực qua Firebase Firestore (không cần đăng nhập) hoặc tự động fallback sang `localStorage` kèm bộ mẫu 10 từ HSK 1.

---

## Hướng dẫn cài đặt & triển khai (3 bước)

### Bước 1: Tạo Firebase Firestore miễn phí & dán cấu hình
1. Truy cập [Firebase Console](https://console.firebase.google.com/) và tạo một Project mới.
2. Vào **Build → Firestore Database → Create database** (chọn chế độ *Test mode* để mọi người có thể đọc/ghi trực tiếp, hoặc thiết lập Rules phù hợp).
3. Vào **Project Settings → Your apps → Add app (Web)**, copy đoạn `firebaseConfig` và dán vào file [`src/firebase.js`](src/firebase.js).

> **Lưu ý:** Nếu chưa cấu hình Firebase, ứng dụng vẫn chạy bình thường ở chế độ lưu cục bộ (`localStorage`) với bộ từ mẫu 10 từ HSK 1.

### Bước 2: Chạy ứng dụng ở máy local
```bash
npm install
npm run dev
```
Mở trình duyệt tại địa chỉ hiển thị trên terminal (thường là `http://localhost:5173/tam-thu-vocab/`).

### Bước 3: Deploy lên GitHub Pages để chia sẻ
1. Đẩy source code lên repository GitHub tên `tam-thu-vocab` (khớp với `base: '/tam-thu-vocab/'` trong `vite.config.js`).
2. Chạy lệnh:
   ```bash
   npm run deploy
   ```
3. Vào **Settings → Pages** trên GitHub, chọn nhánh `gh-pages` làm nguồn xuất bản và chia sẻ link `https://Duck-Taam06.github.io/tam-thu-vocab/` cho bạn bè.
