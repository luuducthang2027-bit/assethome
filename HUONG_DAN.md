# Cổng ứng dụng QLTS — Hướng dẫn cài đặt

## 1. Tạo backend (Google Sheet + Apps Script)
1. Google Sheet dữ liệu: **Home Web** (ID đã gắn sẵn trong Code.gs, dòng `SHEET_ID`).
2. Extensions → Apps Script → xoá nội dung cũ, dán toàn bộ file **Code.gs**.
3. Sửa dòng `ADMIN_PASSWORD_INIT` thành mật khẩu của bạn → Lưu.
4. Chọn hàm **setup** → Run (cấp quyền khi Google hỏi). Sheet sẽ có các tab Users, Sessions, ImportLog.
5. Deploy → New deployment → loại **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Copy link kết thúc bằng `/exec`.

## 2. Gắn link vào trang
Mở **index.html**, tìm dòng `var API_URL = '';` và dán link `/exec` vào giữa hai dấu nháy.
(Để trống = chế độ chạy thử, đăng nhập admin / admin, dữ liệu chỉ lưu trên máy đang mở.)

## 3. Đưa lên GitHub
Repo: **luuducthang2027-bit/assethome**, tải index.html lên, bật Settings → Pages → branch main.
Link trang: `https://luuducthang2027-bit.github.io/assethome/`

## 4. Dùng hằng ngày
- Đăng nhập một lần (tick "Ghi nhớ trên máy này") → máy nhớ 7 ngày (admin 12 giờ) hoặc tới khi bấm **Đăng xuất**.
- Admin: **Người dùng & quyền** → thêm tài khoản, tick ứng dụng được dùng, tick "Được import dữ liệu".
- **Import dữ liệu**: kéo thả file → hệ thống tự nhận loại file theo tên, kiểm tra (đọc được không, dòng tiêu đề, số dòng, cột bắt buộc, dòng trùng) → báo **File OK / OK – có cảnh báo / File lỗi** → bấm **Lưu vào hệ thống**.
  Dữ liệu mới nhất của mỗi loại file nằm ở tab `DATA_<loại>` trong Google Sheet; dữ liệu cũ chỉ bị thay khi file mới tải lên đủ dòng.
- Sửa link hoặc thêm ứng dụng: sửa mảng `APPS` trong index.html. Thêm loại file: sửa mảng `FILE_TYPES` (cột bắt buộc ghi ở `need`).

## 5. Lưu ý về phân quyền
Trang chủ ẩn các tool mà tài khoản không có quyền. Nhưng link GitHub của từng tool vẫn mở được nếu ai đó biết link.
Để chặn hẳn, mỗi tool cần gọi backend cổng (action `checkApp` kèm token) khi mở — làm ở bước tiếp theo.
