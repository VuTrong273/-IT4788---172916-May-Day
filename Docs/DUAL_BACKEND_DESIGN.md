# Thiết kế kết nối hai backend May Day

## Quyết định

Ứng dụng hỗ trợ hai **không gian làm việc độc lập**:

- `own`: backend NestJS hiện có, giữ nguyên mã gọi API và dữ liệu.
- `teacher`: backend Spring Boot DrMayDayBackend, dùng adapter riêng.

Người dùng đăng nhập riêng vào mỗi backend. Token, hồ sơ, ID bệnh nhân, ID bệnh án và bộ nhớ đệm được gắn với `backendId`. Không dùng JWT hoặc ID của backend này để gọi backend kia. Chức năng chỉ có ở `own` mở trong không gian làm việc `own` và sử dụng phiên đăng nhập `own`; màn hình phải ghi rõ nguồn dữ liệu.

## Ranh giới mã nguồn

```text
UI và mô hình hiển thị chung
    -> chọn BackendContext (own | teacher)
    -> hợp đồng chức năng (Auth, Profile, MedicalRecords, ...)
       -> OwnAdapter: gọi nguyên các API hiện có
       -> TeacherAdapter: gọi Spring Boot và ánh xạ DTO
```

Mỗi hợp đồng định nghĩa thao tác theo nhu cầu của UI, không dùng tên endpoint làm giao diện lập trình. Ví dụ `login(identifier, password)` trả `SessionIdentity` chung. `TeacherAdapter` gửi `login_identifier`, đọc `access_token` và `user`; `OwnAdapter` tiếp tục gửi `phone`, đọc `token` và `user_info`.

## Cấu hình và phiên

- `own`: URL hiện có, mặc định local cổng `3000`.
- `teacher`: URL riêng. Server đang cung cấp API tại `http://160.191.46.107:8090/api/v1`; web local dùng proxy Vite `/teacher-api`, mobile dùng `EXPO_PUBLIC_TEACHER_API_URL` hoặc URL mặc định này.
- Lưu phiên theo khóa riêng: `mayday.session.own` và `mayday.session.teacher`. Web và mobile đều cần cách lưu tương ứng nền tảng.
- Cùng một màn hình chỉ nhận một `BackendContext`. Cache và query key bắt đầu bằng `backendId` để không lẫn dữ liệu.
- Khi đổi không gian làm việc, dùng phiên đã có của backend được chọn hoặc yêu cầu đăng nhập vào backend đó. Đăng xuất một backend chỉ xóa phiên của backend ấy.
- Không tự động chuyển request lỗi sang backend còn lại. Nếu không có API tương ứng, điều hướng người dùng sang không gian làm việc hỗ trợ chức năng đó.

## Ánh xạ bắt buộc cho backend thầy

1. **Giao thức chung:** `code=1000` là thành công kể cả HTTP 201; `1001` là lỗi validation. Ánh xạ mã lỗi `1001`–`1012`, đặc biệt 401/403, thay cho nhóm `300x`/`3101` của backend hiện có.
2. **Auth:** `/auth/login` dùng `login_identifier`; response dùng `access_token`, `refresh_token`, `user`. Đăng ký là `/auth/register` với `username`, `phone_number`, `confirm_password`. Khôi phục mật khẩu qua `phone_number` và `reset_token`, không dùng email/OTP của backend hiện có.
3. **Vai trò:** chuyển `admin`, `bac_si`, `benh_nhan`, `dieu_duong` thành vai trò UI. Không giả định `role_id` của hai database giống nhau. Backend thầy không có `/auth/access`; quyền màn hình teacher lấy từ vai trò và năng lực adapter, còn server vẫn quyết định quyền cuối cùng.
4. **Hồ sơ:** dùng `/profile/person`, `/profile/patient`, `/profile/employee`; đổi `phone`/`phone_number`, ngày sinh và các giá trị giới tính theo DTO backend.
5. **Bệnh án:** phân biệt `/medical-records` (hồ sơ y khoa) và `/medical_records` (phiếu động). Trang danh sách của Spring Boot trả phân trang trong `data.content` hoặc `data.items`, không phải mảng và `total` ngoài envelope như nhiều màn hình hiện tại.
6. **Các nhóm còn lại:** ánh xạ riêng admin, cơ sở, mẫu phiếu, câu trả lời, ảnh, tổn thương, UAS7, đơn thuốc và xét nghiệm. Kiểm tra cả method, query, body và response; trùng đường dẫn không bảo đảm trùng hợp đồng.

## Năng lực và điều hướng

Tạo bảng `capabilities` theo backend, ví dụ `emailRecovery`, `medicalRecordAccept`, `imageUpload`, `uas7`. Màn hình chỉ hiển thị thao tác khi backend hiện tại hỗ trợ. Với năng lực chỉ có ở `own`, nút chuyển sang không gian `own` thay vì gửi token teacher tới own. Dữ liệu không được chuyển ngầm giữa hai database; nếu cần đồng bộ sau này, phải có yêu cầu và API đồng bộ riêng.

## Kiểm tra chấp nhận

- Đăng nhập, đăng xuất và khôi phục phiên của mỗi backend độc lập.
- Đổi backend không làm lộ hồ sơ hoặc cache của backend kia.
- Mỗi thao tác UI được đối chiếu controller và DTO của backend đích, gồm cả lỗi và quyền.
- Test hợp đồng adapter bằng phản hồi mẫu của từng backend; sau đó kiểm thử tích hợp khi cả hai server chạy.
- Web dùng proxy hoặc CORS được cấu hình cho backend Spring Boot; mobile dùng địa chỉ LAN truy cập được từ thiết bị.

## Trạng thái triển khai

Web và mobile có lối vào `Backend thầy` riêng. Đăng nhập dùng `login_identifier`, lưu phiên độc lập, đọc hồ sơ người dùng và danh sách bệnh án hoặc lịch sử khám theo vai trò. Không gian backend của bạn và các API hiện có vẫn hoạt động riêng. OpenAPI của server công khai hiện liệt kê 79 đường dẫn; không có các tuyến phiếu động, tiếp nhận bệnh án và email khôi phục mà giao diện hiện tại dùng. Các chức năng này tiếp tục ở không gian backend của bạn.

Đây là lớp kết nối đầu tiên. Các thao tác ghi và màn hình nghiệp vụ khác của backend thầy cần adapter theo từng DTO trong OpenAPI đang chạy; chưa được nối vào giao diện hiện tại. Không dùng tài khoản thật qua HTTP công khai khi chưa có HTTPS. Bản web triển khai trên HTTPS cần reverse proxy cùng origin hoặc URL HTTPS cho backend thầy; cấu hình Vite proxy hiện chỉ áp dụng khi chạy `npm run dev`.
