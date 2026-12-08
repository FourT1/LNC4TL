# Hướng dẫn cấu hình Gmail SMTP & Email OTP 6 số cho Lưu Nhật Các

Tài liệu này hướng dẫn thiết lập gửi mã xác thực OTP 6 chữ số qua Gmail SMTP cho project Supabase **`luunhatcac`** (`awqzedkkgdyjfsdwmfgf`, URL: `https://awqzedkkgdyjfsdwmfgf.supabase.co`).

---

## Bước 1: Bật Xác minh 2 bước & Tạo Google App Password (16 ký tự)

1. Đăng nhập tài khoản Gmail dùng làm hộp thư gửi mail hệ thống tại `https://myaccount.google.com/security`.
2. Trong mục **Cách bạn đăng nhập vào Google**, bật **2-Step Verification (Xác minh 2 bước)** nếu chưa bật.
3. Truy cập trang tạo mật khẩu ứng dụng: `https://myaccount.google.com/apppasswords`.
4. Nhập tên ứng dụng (ví dụ: `Luu Nhat Cac Supabase`) rồi bấm **Create (Tạo)**.
5. Sao chép chuỗi **App Password gồm 16 ký tự** mà Google hiển thị (bỏ toàn bộ dấu cách ở giữa khi dán, ví dụ: `abcdxyzwefghijkl`).

> **Lưu ý:** Phải dùng **App Password 16 ký tự**, không dùng mật khẩu đăng nhập Gmail thông thường.

---

## Bước 2: Điền Gmail SMTP vào Supabase Dashboard

1. Mở Supabase Dashboard của project **`luunhatcac`** (`awqzedkkgdyjfsdwmfgf`).
2. Vào **Authentication → SMTP Settings** (hoặc **Project Settings → Authentication → SMTP Settings**).
3. Bật công tắc **Enable Custom SMTP** và điền chính xác các thông số sau:

| Trường cấu hình | Giá trị thiết lập |
| --- | --- |
| **Sender email** | Địa chỉ Gmail của Admin (ví dụ: `admin.luunhatcac@gmail.com`) |
| **Sender name** | `Lưu Nhật Các` |
| **Host** | `smtp.gmail.com` |
| **Port number** | `465` |
| **Username** | Địa chỉ Gmail của Admin (trùng với *Sender email*) |
| **Password** | Chuỗi **App Password 16 ký tự** vừa tạo ở Bước 1 |
| **Minimum interval per user** | `60` (`60s` — khớp bộ đếm ngược gửi lại mã trên giao diện) |

4. Bấm **Save** để lưu cấu hình SMTP.

---

## Bước 3: Thiết lập độ dài & thời hạn mã OTP 6 số

1. Trong Supabase Dashboard, vào **Authentication → Providers → Email** (hoặc **Project Settings → Authentication**).
2. Cấu hình các thông số xác thực Email:
   - **Enable Email provider**: `ON`
   - **Confirm email**: `ON` (bắt buộc xác thực mã OTP 6 số khi đăng ký tài khoản mới)
   - **Email OTP Length**: `6` (6 chữ số)
   - **Email OTP Expiration**: `600` (600 giây = **10 phút**, khớp thông báo *"Mã có hiệu lực trong 10 phút"* trong mẫu email và giao diện ứng dụng)
3. Bấm **Save**.

---

## Bước 4: Dán 2 mẫu Email HTML vào Email Templates

Vào **Authentication → Email Templates** trên Supabase Dashboard và cập nhật 2 mẫu sau:

### 4.1. Mẫu xác thực đăng ký tài khoản (**Confirm signup**)
- **Subject heading:**
  ```text
  [Lưu Nhật Các] Xác thực tài khoản của bạn
  ```
- **Message body (HTML Source):** mở tệp [`confirm_signup.html`](./confirm_signup.html), sao chép toàn bộ nội dung HTML và dán vào ô soạn thảo mã nguồn, sau đó bấm **Save**.

### 4.2. Mẫu khôi phục mật khẩu (**Reset password**)
- **Subject heading:**
  ```text
  [Lưu Nhật Các] Mã đặt lại mật khẩu của bạn
  ```
- **Message body (HTML Source):** mở tệp [`recovery.html`](./recovery.html), sao chép toàn bộ nội dung HTML và dán vào ô soạn thảo mã nguồn, sau đó bấm **Save**.

---

## Kiểm tra nhanh sau khi thiết lập

1. Mở ứng dụng **Lưu Nhật Các** → chuyển sang tab **Đăng Ký** → đăng ký bằng một địa chỉ email thật.
2. Hộp thư nhận được email từ **`Lưu Nhật Các`** hiển thị thẻ sáng màu ngà `#FAF7F0` kèm **mã OTP 6 chữ số** nổi bật (không chứa đường dẫn xác thực trình duyệt).
3. Nhập hoặc dán 6 chữ số vào màn hình OTP của ứng dụng để tự động xác thực và vào thẳng không gian làm việc.
4. Tại màn hình **Đăng Nhập**, bấm **Quên mật khẩu?** → nhập email để kiểm tra luồng nhận mã OTP khôi phục và đặt mật khẩu mới.
