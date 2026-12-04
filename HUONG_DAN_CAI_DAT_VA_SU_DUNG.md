# HƯỚNG DẪN CÀI ĐẶT, TRIỂN KHAI & SỬ DỤNG NỀN TẢNG PHIẾU HỌC TẬP 4 TRẠM

## PHẦN 1: CẤU HÌNH CƠ SỞ DỮ LIỆU MIỄN PHÍ (SUPABASE)
1. Truy cập https://supabase.com -> Đăng nhập bằng tài khoản GitHub hoặc Google -> Nhấn **New Project**.
2. Đặt tên dự án (VD: `phieu-hoc-tap-4-tram`), nhập mật khẩu Database, chọn Region **Singapore** -> Nhấn **Create new project**.
3. Sau khi tạo xong, vào mục **SQL Editor** ở thanh menu trái -> Nhấn **New query** -> Mở file `supabase/schema.sql` trong bộ mã nguồn này, copy toàn bộ dán vào và nhấn **Run**.
4. Vào mục **Project Settings -> API**, copy 3 thông số sau:
   - `Project URL` -> gán cho `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key -> gán cho `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key -> gán cho `SUPABASE_SERVICE_ROLE_KEY`

## PHẦN 2: ĐƯA WEBSITE LÊN INTERNET MIỄN PHÍ (VERCEL)
1. Tạo tài khoản miễn phí tại https://github.com và https://vercel.com.
2. Tải thư mục dự án `phieu-hoc-tap-4-tram` lên một Repository mới trên GitHub.
3. Đăng nhập Vercel -> Nhấn **Add New Project** -> Chọn Repository vừa tạo.
4. Tại mục **Environment Variables**, thêm 3 biến môi trường đã lấy từ Supabase ở Phần 1.
5. Nhấn **Deploy**. Sau khoảng 1 phút, website sẽ có đường link chính thức (dạng `https://phieu-hoc-tap-4-tram.vercel.app`) để dùng cho cả trường!

## PHẦN 3: CHẠY THỬ TRÊN MÁY TÍNH CÁ NHÂN (LOCAL)
1. Cài đặt Node.js (phiên bản 18 trở lên) tại https://nodejs.org.
2. Đổi tên file `.env.example` thành `.env.local` và điền 3 khóa của Supabase.
3. Mở Terminal tại thư mục dự án và chạy 2 lệnh:
   ```bash
   npm install
   npm run dev
   ```
4. Mở trình duyệt tại `http://localhost:3000`.
