# Lưu ảnh tour dùng chung cho web và mobile

Vendor tải ảnh một lần trên web qua `/api/v1/vendors/tours/upload-image/`.
Backend trả URL để lưu vào tour; web và mobile dùng cùng URL này.
Database chỉ lưu URL, không lưu nội dung ảnh.

## Supabase Storage khi deploy

1. Tạo public bucket `tour-images` trên Supabase Storage.
2. Cấu hình môi trường backend:

   ```env
   SUPABASE_STORAGE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=YOUR_BACKEND_SERVICE_ROLE_KEY
   SUPABASE_TOUR_BUCKET=tour-images
   ```

3. Khởi động lại backend. Tải ảnh tour trên web và kiểm tra URL trả về có dạng
   `https://YOUR_PROJECT.supabase.co/storage/v1/object/public/tour-images/tours/...`.
4. Mở URL trong trình duyệt không đăng nhập để kiểm tra bucket cho đọc công khai.
   Sau đó kiểm tra cùng tour trên mobile.

Service role key chỉ được đặt ở backend, không đặt trong biến `VITE_*` hay app mobile.
Backend đã cấu hình Supabase sẽ báo lỗi nếu upload thất bại, không âm thầm lưu về ổ đĩa local.
Ảnh trong bucket không phụ thuộc vòng đời bản deploy hay máy phát triển.

## Lưu trên ổ đĩa máy chủ

Khi chưa cấu hình Supabase, backend lưu ảnh vào `MEDIA_ROOT` và trả `/media/tours/...`.
Nếu dùng cách này trong production, phải mount ổ đĩa bền vững vào `MEDIA_ROOT`
và cấu hình reverse proxy phục vụ `/media/` từ thư mục đó.
Django chỉ tự phục vụ media trong chế độ DEBUG.
Không dùng ổ đĩa tạm của container để lưu ảnh cần giữ qua deploy.

## Ảnh cũ

Chuyển các tệp ảnh cũ còn tồn tại sang bucket rồi cập nhật URL tour tương ứng,
hoặc giữ thư mục media trên ổ đĩa bền vững.
Ảnh đã mất khỏi ổ đĩa phải được khôi phục từ bản gốc hoặc backup;
thay đổi code không khôi phục được nội dung tệp đã mất.
