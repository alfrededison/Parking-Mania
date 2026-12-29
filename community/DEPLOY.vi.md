# Hướng dẫn đưa trang Community Scenarios lên HelioHost Tommy

Toàn bộ trang nằm gọn trong thư mục `community/`, không cần build step, không cần Composer hay npm. Mặc định dùng **PHP + SQLite** nên bạn chỉ cần upload lên là chạy ngay.

## 1. Upload lên Tommy (Plesk)

1. Đăng nhập **Plesk** trên tài khoản HelioHost Tommy của bạn.
2. Mở **Files** → vào thư mục `httpdocs/`.
   - Nếu muốn chạy ở `https://domain-cua-ban.heliohost.us/community/`: tạo thư mục `community` trong `httpdocs/` và upload toàn bộ nội dung trong `community/` vào đó.
   - Nếu muốn chạy thẳng ở trang chủ `https://domain-cua-ban.heliohost.us/`: upload toàn bộ nội dung *bên trong* `community/` trực tiếp vào `httpdocs/`.
3. Đảm bảo các file ẩn `.htaccess` và `data/.htaccess` cũng được upload đầy đủ (chúng chặn tải trực tiếp file database và `config.php`).

## 2. Chỉnh cấu hình `config.php`

Mở `config.php` bằng trình soạn thảo trong Plesk và đổi ít nhất 2 dòng sau:

```php
// Đặt khoá bí mật để xoá bài spam / không phù hợp từ nút "Quản trị" ở chân trang
'admin_key' => 'mot-chuoi-bi-mat-rat-dai-va-kho-doan',

// Đổi salt ngẫu nhiên dùng để băm IP (rate limit & thích)
'ip_salt' => 'mot-chuoi-ngau-nhien-khac-cho-rieng-ban',
```

Ngoài ra bạn có thể chỉnh:
- `'default_lang' => 'vi'` (hoặc `'en'`)
- `'game_url'` (nếu bạn tự host bản game riêng)
- `'submit_max_per_hour' => 5`, `'submit_max_per_day' => 20`

## 3. Kiểm tra quyền thư mục `data/`

- Lần đầu có người mở trang, PHP sẽ tự tạo file `data/scenarios.sqlite` và bảng dữ liệu.
- Nếu trang báo lỗi *"Cannot create data directory"* hoặc *"Database unavailable"*:
  - Trong Plesk File Manager, chọn thư mục `data/` → **Change Permissions** → đảm bảo user chạy PHP có quyền ghi (`0755` hoặc `0775`).
  - Kiểm tra PHP Version trong Plesk (**PHP Settings**): nên chọn PHP **8.1+**, đảm bảo extension `pdo_sqlite` đã bật (mặc định trên Tommy đã có sẵn).

## 4. (Tuỳ chọn) Chuyển sang MySQL / MariaDB

Nếu bạn muốn lưu bằng MariaDB trên Tommy thay vì SQLite:

1. Vào **Plesk → Databases → Add Database**, tạo DB và user.
2. Trong `config.php`, đổi:
   ```php
   'db_driver' => 'mysql',
   'mysql' => [
       'host' => 'localhost',
       'port' => 3306,
       'dbname' => 'ten_db_trong_plesk',
       'user' => 'ten_user_trong_plesk',
       'pass' => 'mat_khau_db',
       'charset' => 'utf8mb4',
   ],
   ```
3. Mở trang web một lần — `db.php` sẽ tự tạo đầy đủ các bảng `scenarios`, `rate_limits`, `scenario_likes`.

## 5. Quản trị & xoá bài

- Khi `'admin_key'` khác rỗng, ở góc dưới bên phải footer sẽ hiện nút **Quản trị**.
- Bấm vào, nhập đúng `admin_key` → khi mở chi tiết một tình huống sẽ thấy nút **Xoá**.
- Bạn cũng có thể sao lưu dữ liệu định kỳ bằng cách tải file `data/scenarios.sqlite` về máy từ Plesk File Manager.

## 6. Nạp các tình huống có sẵn

`seed.json` chứa 21 tình huống, từ dễ đến cực khó. Để đưa chúng lên trang:

- Đặt `'admin_key'` trong `config.php`, mở `https://<tên miền>/community/seed.php`, nhập key rồi bấm **Load**; hoặc
- chạy `php seed.php` nếu máy chủ có dòng lệnh.

Chạy lại bao nhiêu lần cũng được: tình huống đã có sẽ được bỏ qua (tình huống bạn đã xoá thì sẽ được thêm lại).

## Cấu trúc thư mục

- `index.php` — Giao diện chính + thẻ Open Graph cho link chia sẻ `?id=...`
- `api.php` — API JSON (list, get, submit, copy, like, report, delete)
- `validate.php` — Kiểm tra mã `TS1.` phía server và trích xuất metadata
- `seed.php`, `seed.json` — Nạp các tình huống có sẵn vào database
- `db.php` — Kết nối & tự tạo schema SQLite / MySQL
- `config.php` — Cấu hình (DB, admin key, salt, rate limit, CORS)
- `assets/style.css` — Giao diện theo đúng phong cách Parking Mania
- `assets/preview.js` — Bộ vẽ bản đồ xem trước 2.5D (đổ bóng, chiều cao, ánh sáng, mưa)
- `assets/app.js` — Song ngữ VI/EN, modal đăng/xem/copy, nút Chơi ngay
- `data/.htaccess` — Chặn truy cập trực tiếp database SQLite
- `.htaccess` — Chặn truy cập `config.php`, `db.php`, `validate.php`, thêm security headers
