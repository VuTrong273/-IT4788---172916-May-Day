# May Day Mobile

Màn hình đăng nhập có lối vào **Backend thầy**. Phiên của backend này lưu riêng với phiên May Day hiện có; nhấn **API thầy** trên thanh đầu trang để chuyển sang đó khi đã đăng nhập backend của dự án. Mặc định app gọi `http://160.191.46.107:8090/api/v1` cho backend thầy. Có thể đặt `EXPO_PUBLIC_TEACHER_API_URL` để thay địa chỉ. URL HTTP hiện phù hợp bản Android thử nghiệm; để dùng iPhone hoặc bản triển khai, cần URL HTTPS cho backend thầy.

Ứng dụng Expo SDK 58 / React Native dùng chung backend với web, không có dữ liệu giả khi API không hoạt động.

## Chạy trên điện thoại

1. Khởi động backend từ thư mục `backend`: `docker compose up -d`. Khi dùng điện thoại, đặt `API_BIND_HOST=0.0.0.0` trong `backend/.env`, sau đó chạy `docker compose up -d api` để áp dụng.
2. Điện thoại và máy tính kết nối cùng Wi-Fi.
3. Trong thư mục `mobile`, chạy `npm ci` rồi `npm start`; mở bằng Expo Go trên Android. Dùng `npm run web` để thử trên trình duyệt.

`npm start` tự chọn IPv4 LAN của máy tính, kiểm tra backend rồi khởi động Expo Go với cache mới. Nếu địa chỉ trong `.env.local` vẫn thuộc máy, địa chỉ đó được giữ lại; địa chỉ HTTPS được giữ để dùng backend từ xa. URL được truyền trực tiếp vào tiến trình Expo, không ghi đè file môi trường. `npm run ios:simulator` dành cho iOS Simulator trên macOS.

Nếu có nhiều card mạng hoặc backend ở máy khác, đặt URL rõ ràng trước khi chạy:

```powershell
$env:EXPO_PUBLIC_API_URL = 'http://192.168.1.10:3000/api/v1'
npm start
```

Thay IP trên bằng IP máy chạy backend. Mở `http://<IP>:3000/` trên trình duyệt điện thoại phải thấy `Hello World!`; nếu không, kiểm tra cùng mạng và quyền truy cập cổng 3000 trong Windows Firewall. `localhost` trên điện thoại trỏ về chính điện thoại.

`npm run start:expo` dùng cấu hình Expo trực tiếp; `npm run web` chạy giao diện trên trình duyệt. Với hai lệnh này, cấu hình `EXPO_PUBLIC_API_URL` trong `.env.local` theo [.env.example](./.env.example). Khởi động lại Expo khi đổi URL.

## Các luồng đã nối backend

- Sàng lọc “Báo động đỏ” trước khi đăng ký (`/red-flag`): không cần tài khoản, vẫn chạy khi mất mạng; xem [README gốc](../README.md#sàng-lọc-báo-động-đỏ-bước-0).
- Đăng ký, đăng nhập, hồ sơ, đổi mật khẩu và email khôi phục.
- Chọn mẫu phiếu đang hoạt động, tạo bệnh án, lịch sử khám, lưu câu trả lời, bác sĩ tiếp nhận và hoàn tất.
- Nhật ký đợt tổn thương: tạo, xem, sửa, xóa; thêm/đổi tên/xóa vị trí; ảnh theo mốc khởi phát, nặng nhất, trở lại bình thường; điểm ngứa/đau/rát 0–10 và số sẩn phù.
- Chấm UAS7 theo ngày, lịch sử và tổng tuần khi bệnh án đang khám hoặc đã hoàn tất và còn mở theo dõi tại nhà.
- Tải ảnh đơn/nhiều ảnh, thư viện ảnh, gắn/gỡ ảnh câu trả lời. Backend lưu MinIO và trả URL có chữ ký, hiệu lực một giờ; tải lại danh sách để lấy URL mới.
- Xét nghiệm, đơn thuốc, quản trị người dùng, cơ sở, mẫu phiếu và phân quyền dùng cùng API với web.

Câu hỏi về thời gian khởi phát định hướng một trong hai phiếu mề đay (dưới 6 tuần / từ 6 tuần). Mỗi phiếu có 5 phần, 17 câu hỏi, chia phần bệnh nhân và bác sĩ; bác sĩ xác nhận chẩn đoán. Backend kiểm tra kiểu dữ liệu, quyền điền và câu bắt buộc trước khi chốt. Phiếu đã chốt không sửa được; nhật ký tại nhà tiếp tục cho đến khi bác sĩ dừng `followup_active`. UAS7 chỉ diễn giải mức độ khi đủ 7 ngày, không nhận ngày tương lai. Các mẫu này phục vụ kiểm tra nghiệp vụ; nội dung chuyên môn cần được cơ sở duyệt trước khi dùng thực tế.

## Kiểm tra

```powershell
npm run lint
npx tsc --noEmit
npm test
npx expo export --platform android --platform web
```

Export kiểm tra đóng gói JavaScript và tài nguyên; không tạo APK hoặc thay thế kiểm thử trên điện thoại thật. Bộ kiểm thử giao diện web sẵn có chạy bằng `npm run test:e2e:web` khi đã cài trình duyệt Playwright.

## Bản cài thử nghiệm Android

`eas.json` có cấu hình `preview` để tạo APK Android. API mặc định được đóng vào bản cài theo `EXPO_PUBLIC_API_URL` trong `eas.json`. Nếu máy backend đổi IP, mở **Địa chỉ máy chủ** ở màn hình đăng nhập, nhập `http://<IP mới>:3000` rồi lưu; không cần build lại. Khi thử offline, hãy mở app, đăng nhập và tải bệnh án ít nhất một lần khi còn mạng. Sau đó tắt mạng để kiểm tra dữ liệu đã lưu và đăng xuất.

```powershell
npx eas-cli@latest build --platform android --profile preview
```

Lời nhắc UAS7 lúc 20:00 có thể dùng thông báo cục bộ. Push từ backend cần thiết bị được cấp quyền thông báo, đăng ký token thành công và cấu hình FCM trong EAS. Bản iPhone thật hiện chưa được ký và kiểm thử.
