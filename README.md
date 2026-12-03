# Sổ hạnh kiểm lớp 11A3

Trang web chấm điểm hạnh kiểm và thi đua tổ cho lớp 11A3, năm học 2026–2027.
Chạy trên GitHub Pages (miễn phí), dữ liệu và đăng nhập dùng Firebase (miễn phí).

## Tính năng

- **Xem không cần đăng nhập**: ai có link cũng xem được điểm, xếp loại, thi đua tổ, lịch trực nhật.
- **Đăng nhập để chỉnh sửa**: chỉ tài khoản do GVCN tạo mới ghi, sửa, xoá được. Có 2 quyền chính:
  - Quản trị (GVCN): mọi thứ, gồm cài đặt và tạo tài khoản
  - Nhập liệu (cán bộ lớp): ghi nhận vi phạm/việc tốt, cộng trừ điểm tổ
- Lưu ý: vì ai có link cũng xem được, link có thể lộ họ tên và vi phạm của học sinh nếu bị chia sẻ ra ngoài lớp.
- **Ghi nhận**: chọn lỗi, bấm tên nhiều học sinh cùng lúc, ghi một lần.
- **Điểm học sinh**: mỗi tháng 100 điểm, cộng tối đa 20 điểm việc tốt.
  Xếp loại: Tốt từ 75, Khá từ 50, Đạt từ 25, dưới 25 là Chưa đạt.
- **Thi đua 4 tổ**: mỗi tổ 1000 điểm mỗi tháng, bị trừ khi thành viên vi phạm,
  điểm làm mới vào ngày 1 hằng tháng. Có bục xếp hạng, diễn biến theo tuần,
  bảng các tháng và cộng/trừ điểm trực tiếp cho tổ.
- **Học kỳ / cả năm**: trung bình các tháng.
- **Cài đặt**: sửa mức điểm từng lỗi, thêm lỗi mới, đổi mốc xếp loại, đổi tổ,
  thêm học sinh, sao lưu và khôi phục, xuất file Excel (CSV).

Mọi con số (điểm nền, điểm tổ, mốc xếp loại, mức trừ từng lỗi) đều sửa được trong trang Cài đặt.

## Hai chế độ chạy

| | Chế độ thử | Chế độ chính thức |
|---|---|---|
| Khi nào | `js/firebase-config.js` để `null` | đã dán cấu hình Firebase |
| Dữ liệu | chỉ lưu trên trình duyệt đang dùng | lưu trên mạng, mọi máy thấy giống nhau |
| Tài khoản | `gvcn`, mật khẩu do GVCN giữ (không ghi trong mã) | GVCN tạo trong trang Cài đặt |

Chế độ thử chỉ để xem trước. Khi dùng thật cho cả lớp, phải bật Firebase (bước 2 bên dưới),
vì ở chế độ thử ai mở trang cũng đọc được mã nguồn và dữ liệu nằm riêng trên từng máy.

## Bước 1: Đưa lên GitHub Pages

1. Tạo repository mới trên GitHub, ví dụ `hanh-kiem-11a3`.
2. Tải toàn bộ thư mục này lên repository.
3. Vào **Settings → Pages → Source: Deploy from a branch**, chọn nhánh `main`, thư mục `/ (root)`, bấm Save.
4. Sau 1–2 phút, trang chạy ở `https://<tên-github>.github.io/hanh-kiem-11a3/`.

## Bước 2: Bật Firebase (đăng nhập thật + dữ liệu dùng chung)

1. Vào <https://console.firebase.google.com>, bấm **Add project**, đặt tên (vd `hanh-kiem-11a3`). Có thể tắt Google Analytics.
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable**.
3. **Authentication → Users → Add user**: tạo tài khoản cho GVCN (email và mật khẩu của thầy/cô).
4. **Build → Firestore Database → Create database** → chọn vị trí `asia-southeast1` → **production mode**.
5. Trong Firestore, tab **Rules**: dán nội dung file `firestore.rules`, sửa `EMAIL_GVCN@gmail.com`
   thành email GVCN ở bước 3, bấm **Publish**.
6. **Project settings (bánh răng) → General → Your apps → biểu tượng `</>`** → đặt tên app → Register.
   Firebase hiện đoạn `firebaseConfig = {...}`.
7. Mở `js/firebase-config.js`, thay `window.FIREBASE_CONFIG = null;` bằng đoạn cấu hình đó,
   và điền `window.ADMIN_EMAIL = "email-gvcn@..."`.
8. **Authentication → Settings → Authorized domains → Add domain**: thêm `<tên-github>.github.io`.
9. Đẩy file đã sửa lên GitHub. Mở trang, đăng nhập bằng tài khoản GVCN.
   Lần đăng nhập đầu tiên, trang tự nạp dữ liệu từ file Excel (tháng 9 đến 27/11).
10. Vào **Cài đặt → Tài khoản** để tạo tài khoản cho lớp trưởng, lớp phó (vd `loppho`, quyền Nhập liệu).
    Các em đăng nhập bằng tên ngắn đó.

Mã `apiKey` của Firebase được phép để công khai trên GitHub; quyền ghi do `firestore.rules`
kiểm soát: người không được GVCN cấp quyền chỉ xem được, không ghi hay sửa được gì.

## Dữ liệu ban đầu

`js/seed.js` được chuyển từ file `Chấm Hạnh Kiểm 11A3.xlsx`: 30 học sinh, 4 tổ, 35 mục lỗi/việc tốt, 228 dòng nhật ký.
Khi chuyển đã:
- sửa 5 ngày bị gõ ngược ngày/tháng (vd `09/08` trong dòng tháng 9 thành `08/09`);
- giữ 10 dòng chỉ có ghi chú (đổi chỗ, ra khỏi chỗ…) thành mục "Ghi chú", 0 điểm, giống file Excel.

## Cấu trúc

```
index.html            khung trang
css/style.css         giao diện
js/app.js             tính điểm và các trang
js/store.js           lưu dữ liệu (trình duyệt hoặc Firebase)
js/seed.js            dữ liệu ban đầu từ Excel
js/firebase-config.js cấu hình Firebase (sửa file này)
firestore.rules       luật bảo mật dán vào Firebase
```
