// ===================================================================
//  CẤU HÌNH FIREBASE (để nhiều người dùng chung dữ liệu trên GitHub Pages)
//  Xem hướng dẫn từng bước trong README.md.
//
//  - Để trống (null) => trang chạy ở CHẾ ĐỘ THỬ: dữ liệu chỉ lưu trên
//    trình duyệt của máy đang dùng, tài khoản mặc định: gvcn / 11a3@2026
//  - Dán cấu hình Firebase vào => CHẾ ĐỘ CHÍNH THỨC: đăng nhập thật,
//    dữ liệu lưu trên mạng, mọi máy thấy cùng một dữ liệu.
// ===================================================================

window.FIREBASE_CONFIG = null;
/* Ví dụ:
window.FIREBASE_CONFIG = {
  apiKey: "AIza....",
  authDomain: "hanh-kiem-11a3.firebaseapp.com",
  projectId: "hanh-kiem-11a3",
  storageBucket: "hanh-kiem-11a3.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
*/

// Email tài khoản giáo viên chủ nhiệm (quản trị cao nhất). Phải trùng với
// email trong file firestore.rules.
window.ADMIN_EMAIL = "";

// Tài khoản học sinh có thể đăng nhập bằng tên ngắn (vd: "loppho").
// Trang sẽ tự ghép thành "loppho@11a3.hk" khi đăng nhập Firebase.
window.USERNAME_DOMAIN = "11a3.hk";
