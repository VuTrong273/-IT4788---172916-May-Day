# May Day backend

Backend cho hệ thống May Day, viết bằng NestJS và TypeScript. Mobile và web sẽ cùng gọi API này. Hợp đồng API của dự án nằm trong [OpenAPI](<../Docs/[MayDay] openapi.yaml>); README này chỉ hướng dẫn chạy và làm việc với code backend.

## Trạng thái hiện tại

Backend đã có bộ khung NestJS, cấu hình môi trường và Docker Compose để chạy API cùng PostgreSQL, kho ảnh S3 trên máy cá nhân. Khi tạo volume PostgreSQL mới, Compose nạp hai file SQL trong `Database/` để tạo bảng và dữ liệu RBAC mẫu. `POST /api/v1/auth/signup` tạo tài khoản bệnh nhân và hồ sơ trong cùng transaction. `POST /api/v1/auth/login` kiểm tra mật khẩu bcrypt và cấp JWT có `jti`, hết hạn sau một giờ. `POST /api/v1/auth/logout` đưa `jti` vào `token_blacklist`, khiến token đó không dùng lại được. `PUT /api/v1/auth/change-password` kiểm tra mật khẩu cũ, lưu hash mật khẩu mới và thu hồi phiên hiện tại. Luồng quên mật khẩu gửi OTP thật qua Gmail tới email khôi phục đã xác minh. Các route API còn lại mặc định phải có JWT hợp lệ; guard kiểm tra chữ ký, hạn dùng, trạng thái tài khoản, danh sách token bị thu hồi và thời điểm đổi mật khẩu. Sau xác thực, guard tra `(method, path)` trong `api_endpoints` và quyền của role qua `permissions_endpoints`, `role_permissions`; không có quyền thì trả `403 / 3101`. Endpoint chưa được đăng ký cũng bị từ chối. `GET /api/v1/profile` trả hồ sơ của người đang đăng nhập; `PUT /api/v1/profile` cập nhật từng phần hồ sơ của chính người đó. Route `GET /` vẫn chỉ trả `Hello World!` để kiểm tra server. Chưa triển khai lưu ảnh.

Các chức năng cần triển khai được mô tả trong [phạm vi backend](../Docs/CHUC_NANG_BACKEND.md). Mobile hiện chỉ dùng API thật; phải cấu hình `EXPO_PUBLIC_API_URL` trước khi đăng nhập.

### Luồng bệnh án dành cho bác sĩ đã triển khai

Backend hỗ trợ `GET /api/v1/medical_records/all` (lọc `status`, phân trang), `GET /api/v1/medical_records/:id`, `GET /api/v1/medical_records/:id/summary` và `POST /api/v1/medical_records/:id/accept`. Bác sĩ xem được bệnh án `pending` chưa ai nhận và bệnh án đã gán cho chính mình. Bệnh nhân chỉ xem được bệnh án của mình; admin có thể xem mọi bệnh án. API tiếp nhận cập nhật có điều kiện `pending` và chưa có bác sĩ, vì vậy hai bác sĩ không thể nhận cùng một hồ sơ. Mobile đã có trang **Bệnh án chờ → Chi tiết → Tiếp nhận** và **Đang khám** dùng dữ liệu thật. Khi chưa có bệnh án, màn hình sẽ hiển thị trạng thái trống.

## Chạy bằng Docker Compose

### Truy cập API qua Cloudflare Tunnel

Tạo tunnel quản lý trên Cloudflare và route `mayday.comviser.com` đến Service URL **`http://api:3000`**. Đây là tên dịch vụ Docker Compose; `localhost` bên trong container `cloudflared` không trỏ đến container API.

Thêm `CLOUDFLARE_TUNNEL_TOKEN=<token của tunnel>` vào `backend/.env` (không đưa token lên Git hoặc chia sẻ qua chat). Sau đó chạy trong thư mục `backend/`:

```powershell
docker compose --profile tunnel up -d
docker compose ps
docker compose logs cloudflared
```

Truy cập `https://mayday.comviser.com/` từ mạng ngoài để kiểm tra. Nếu trả về `Hello World!`, nhập `https://mayday.comviser.com` ở mục **Địa chỉ máy chủ** trong APK. Tunnel và API chạy cùng máy tính qua Docker Compose; không cần mở cổng router. Nếu trước đó đã cài dịch vụ `cloudflared` trực tiếp trên Windows cho cùng tunnel, dừng dịch vụ đó để tránh chạy hai bản kết nối không cần thiết.

Mở Docker Desktop trước. Từ thư mục `backend/`:

```powershell
Copy-Item .env.example .env
```

Trong `.env`, điền `POSTGRES_PASSWORD`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `JWT_SECRET`. Sửa `DATABASE_URL` để dùng đúng user, mật khẩu, tên DB và cổng PostgreSQL ở `localhost` nếu sau này chạy API trực tiếp bằng npm. Mật khẩu DB cho cấu hình Compose hiện tại nên chỉ dùng chữ/số để ghép vào URL kết nối; không commit `.env`. `JWT_SECRET` cần ít nhất 32 ký tự. Các giá trị trong `.env.example` chỉ là ví dụ, không phải secret dùng được.

Để gửi OTP qua Gmail, thêm `GMAIL_USER` (địa chỉ Gmail gửi) và `GMAIL_APP_PASSWORD` (App Password của tài khoản đó) vào `.env`. Gmail yêu cầu bật xác minh hai bước để tạo App Password. Không dùng mật khẩu đăng nhập Gmail thường; không đưa App Password vào chat, log hoặc Git. Nếu chưa cấu hình, các API gửi OTP sẽ trả lỗi `502 / 9903`; đăng nhập và các API khác vẫn dùng được.

Khi chạy Expo Web ở `http://localhost:8081`, backend ở chế độ `development` tự cho phép origin này gọi API qua CORS. Nếu web chạy từ địa chỉ hoặc cổng khác, thêm origin đầy đủ vào `CORS_ORIGINS` trong `.env` (nhiều origin ngăn bằng dấu phẩy) rồi tạo lại container API. Môi trường không phải `development` không tự mở CORS; cần khai báo rõ các origin được phép.

```powershell
docker compose up --build -d
docker compose ps
docker compose logs db minio-init api
Invoke-RestMethod http://localhost:3000/
```

Compose dùng `pgsty/silo` cho môi trường local vì image MinIO chính chủ hiện không tải được từ Docker Hub hoặc Quay trên máy đang thử. Silo là fork tương thích S3 của MinIO, không phải image do MinIO phát hành; `minio-init` dùng `mcli` đi kèm để tạo bucket. Hợp đồng API của dự án không thay đổi. Nếu bước tải image còn lỗi, chạy riêng `docker pull docker.io/pgsty/silo:RELEASE.2026-10-18T00-00-00Z` để xem thông báo đầy đủ; lỗi này xảy ra trước khi API hoặc SQL khởi động.

Kết quả HTTP hiện tại là `Hello World!`. PostgreSQL nghe tại `localhost:5432`, MinIO API tại `localhost:9000`, MinIO Console tại `http://localhost:9001`. Cổng có thể đổi qua `POSTGRES_PORT`, `MINIO_PORT`, `MINIO_CONSOLE_PORT`, `API_PORT`. Mặc định các cổng chỉ mở trên máy chạy Docker. Khi cần thử API bằng điện thoại trong cùng Wi-Fi, đặt `API_BIND_HOST=0.0.0.0` và cấu hình mobile gọi địa chỉ IP LAN của máy; chỉ làm vậy trong mạng tin cậy.

Để thử đăng nhập sau khi `docker compose up --build -d`, dùng tài khoản admin demo của seed SQL:

```powershell
$body = @{ phone = '0900000000'; password = 'Admin@123' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri 'http://localhost:3000/api/v1/auth/login' -ContentType 'application/json' -Body $body
```

Kết quả thành công có `code: "1000"`, `data.token` và `data.user_info`. Đây chỉ là tài khoản demo cho local; không dùng trên server công khai. Không commit hoặc chia sẻ token nhận được.

Để thử route cần đăng nhập, dùng token vừa nhận (chạy trong cùng cửa sổ PowerShell):

```powershell
$login = Invoke-RestMethod -Method Post -Uri 'http://localhost:3000/api/v1/auth/login' -ContentType 'application/json' -Body $body
Invoke-RestMethod -Uri 'http://localhost:3000/api/v1/profile' -Headers @{ Authorization = "Bearer $($login.data.token)" }
```

Kết quả thành công có `code: "1000"` và `data` là hồ sơ admin. Nếu gọi `/api/v1/profile` không có token, API trả HTTP 401 với `code: "3003"`. Token sai hoặc đã hết hạn lần lượt trả `3001` hoặc `3002`.

Để tạo tài khoản bệnh nhân, mở app, chọn **Bệnh nhân → Đăng ký**, nhập họ tên, số điện thoại mới và mật khẩu tối thiểu 6 ký tự. Backend tự gán role `patient`, băm mật khẩu và tạo cả hồ sơ trong bảng `patients`. Sau khi đăng ký, app chuyển về màn hình đăng nhập. Số điện thoại đã tồn tại trả `409 / 3006`; API không trả mật khẩu hoặc hash.

Để thử đăng xuất, đăng nhập trên app rồi bấm **Đăng xuất**. App gọi `POST /api/v1/auth/logout` với JWT hiện tại và xóa phiên đã lưu trên điện thoại. Backend trả `200 / 1000`; dùng lại JWT đó sẽ bị từ chối với `401 / 3001`. Nếu mạng hoặc backend lỗi, app vẫn xóa phiên cục bộ nhưng thông báo chưa thu hồi được token trên server.

Để thử đổi mật khẩu, đăng nhập trên app rồi vào **Đổi mật khẩu**. Nhập mật khẩu hiện tại và mật khẩu mới (ít nhất 6 ký tự, khác mật khẩu hiện tại). Thành công thì phiên hiện tại bị thu hồi, app xóa token lưu trên máy và yêu cầu đăng nhập lại. Mật khẩu cũ không còn đăng nhập được; mật khẩu mới đăng nhập được. Mật khẩu hiện tại sai trả `400 / 3009`.

Để thử quên mật khẩu: đăng nhập trên app → **Xem hồ sơ của tôi → Thiết lập email khôi phục**. Nhập email bạn kiểm soát và mật khẩu hiện tại; nhận OTP qua email rồi nhập mã để xác minh. Mỗi tài khoản có tối đa một email khôi phục, một email không dùng cho hai tài khoản. Sau đó đăng xuất, ở màn hình đăng nhập bấm **Quên mật khẩu?**, nhập **email đã xác minh**; OTP sẽ được gửi trực tiếp đến email đó, không cần nhập số điện thoại. Mã có hiệu lực 10 phút, sai 5 lần phải gửi lại. Thành công thì đăng nhập bằng mật khẩu mới. Backend không trả OTP trong API hay ghi OTP vào log.

### Cập nhật database đang có dữ liệu

Nếu đã chạy dự án trước khi thêm email khôi phục, **không xóa volume**. Mở PowerShell trong `backend/` và chạy migration một lần, trước khi dùng các API email:

```powershell
Get-Content -Raw -LiteralPath ..\Database\migrations\002_recovery_email.sql | docker compose exec -T db psql -v ON_ERROR_STOP=1 -U mayday -d mayday
```

Nếu bạn đã đổi `POSTGRES_USER` hoặc `POSTGRES_DB` trong `.env`, thay `mayday` ở lệnh cho khớp. Migration có thể chạy lại an toàn. Sau đó cấu hình Gmail trong `.env` và chạy `docker compose up --build -d api`.

Để thử cập nhật hồ sơ, vào **Xem hồ sơ của tôi → Chỉnh sửa họ tên → Lưu thay đổi**. App gửi `PUT /api/v1/profile` cùng JWT. Backend chỉ lấy ID người dùng từ token, không nhận ID từ body; trường `phone` và `role_id` không được sửa qua API này. Các trường hành chính của bệnh nhân trong OpenAPI cũng được hỗ trợ qua API, nhưng giao diện hiện mới cho sửa họ tên.

```powershell
docker compose down
```

Lệnh trên dừng và xóa container nhưng giữ dữ liệu trong volume. Hai script `Database/000_RelationshipTable.sql` và `Database/001_Seed_RBAC.sql` **chỉ chạy khi PostgreSQL khởi tạo volume trống lần đầu**. Nếu sửa SQL về sau, cần migration; `docker compose up` không tự chạy lại script. Seed hiện chứa tài khoản admin demo `0900000000 / Admin@123`, chỉ dùng ở môi trường thử nghiệm, không đưa lên server công khai. Không dùng `docker compose down -v` nếu cần giữ dữ liệu: lệnh đó xóa cả volume database và ảnh.

Compose đặt tên volume riêng `mayday_postgres_data_v1` và `mayday_minio_data_v1` để tránh dùng nhầm dữ liệu của project khác. Nếu đã từng chạy bản Compose dùng tên volume cũ, việc chạy lại sẽ tạo volume May Day mới; volume cũ không bị xóa. Healthcheck PostgreSQL thử đăng nhập vào database May Day, không chỉ kiểm tra cổng đã mở.

## Chạy API trực tiếp bằng npm

Để thống nhất môi trường phát triển, dùng Node.js 24.15 trở lên và npm. Mức này cũng đáp ứng yêu cầu của công cụ tạo module NestJS. Từ thư mục gốc repository:

```powershell
cd backend
npm ci
Copy-Item .env.example .env
npm run start:dev
```

Trước khi chạy `start:dev`, điền các biến trong `.env` như phần Docker Compose. Nếu đã tạo `.env`, không cần `Copy-Item` lần nữa. Có thể chạy riêng PostgreSQL và kho ảnh bằng `docker compose up -d db minio minio-init`, rồi chạy API bằng npm để tự reload khi sửa code. Chức năng đăng nhập dùng PostgreSQL khi có request; API ảnh dùng MinIO để lưu file và cấp URL ảnh có chữ ký qua backend.

Mặc định server nghe ở `http://localhost:3000`. Mở PowerShell khác và thử:

```powershell
Invoke-RestMethod http://localhost:3000/
```

Kết quả hiện tại là `Hello World!`. `start:dev` tự khởi động lại khi sửa code; nhấn `Ctrl+C` để dừng.

## Kiểm tra trước khi commit

Backend đã bổ sung 58 API cho bệnh nhân, tài khoản nhân viên, cơ sở khám, RBAC, mẫu phiếu, xét nghiệm và đơn thuốc. Xem [danh mục API và quy tắc nghiệp vụ](./OPERATIONS_API.md).

Thông báo trong app dùng `GET /api/v1/notifications`, `PUT /api/v1/notifications/read-all` và `PUT /api/v1/notifications/:key/read`. DB có sẵn cần áp dụng [migration 008](../Database/migrations/008_notifications.sql) và [009](../Database/migrations/009_record_accepted_at.sql) trước khi chạy backend mới. Danh sách được suy ra từ bệnh án, xét nghiệm, đơn thuốc và ngày tái khám; bảng `notification_reads` chỉ lưu trạng thái đã đọc.

Bản hoàn thiện đã đăng ký đủ 106 route trong OpenAPI, gồm phiếu khám, ảnh, đợt/vị trí/mốc tổn thương và UAS7. [Biên bản nghiệm thu](../Docs/NGHIEM_THU.md) ghi phạm vi và giới hạn kiểm chứng. DB có sẵn cần áp dụng lần lượt các migration chưa chạy; đặc biệt [005](../Database/migrations/005_dynamic_roles_and_intake.sql) thêm luồng vai trò tùy chỉnh và cấu hình chọn mẫu. Compose chỉ tự chạy SQL khi volume DB mới.

Chạy trong thư mục `backend/`:

```powershell
npm run build
npm run lint
npm test
npm run test:e2e
```

`build` kiểm tra biên dịch; `lint` kiểm tra mã nguồn; `test` chạy unit test; `test:e2e` kiểm tra HTTP với repository giả.

## Các file chính

- `src/main.ts`: đọc `.env`, kiểm tra cấu hình rồi khởi động ứng dụng ở `PORT` (mặc định `3000`).
- `src/config/env.ts`: đọc và kiểm tra cấu hình PostgreSQL, MinIO, JWT trước khi server mở cổng.
- `src/app.module.ts`: module gốc, nơi nối các module nghiệp vụ.
- `src/auth/`: API đăng ký bệnh nhân, đăng nhập, đăng xuất, truy vấn tài khoản, cấp và kiểm tra JWT.
- `src/profile/`: API xem và cập nhật hồ sơ cá nhân của người đang đăng nhập.
- `src/app.controller.ts`: route HTTP mẫu; controller nhận request và trả response.
- `src/app.service.ts`: logic mẫu được controller gọi.
- `src/app.controller.spec.ts`, `test/app.e2e-spec.ts`: test mẫu.

Khi bắt đầu làm API thật, tạo module theo từng phần nghiệp vụ như auth, profile, medical records; không dồn toàn bộ endpoint vào `AppController`.

## Quy ước khi phát triển API

- Đọc endpoint, schema, mã lỗi và quyền trong [OpenAPI](<../Docs/[MayDay] openapi.yaml>) trước khi code. Cấu trúc database tham chiếu [schema SQL](../Database/000_RelationshipTable.sql) và [seed RBAC](../Database/001_Seed_RBAC.sql).
- API nghiệp vụ dùng base path `/api/v1`; response có dạng `{code, message, data}` theo OpenAPI. Hiện đã có `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `PUT /auth/change-password`, `GET /profile` và `PUT /profile`; route mẫu `GET /` nằm ngoài API nghiệp vụ.
- PRD xác định ba nhóm actor Patient, Staff, Admin. Bản demo đầu tiên dùng các role mặc định `admin`, `doctor`, `patient`; `doctor` không đại diện cho toàn bộ Staff. Xem [phạm vi chức năng backend](../Docs/CHUC_NANG_BACKEND.md).
- Không commit `.env`, mật khẩu, token hoặc dữ liệu bệnh nhân thật. `.env.example` chỉ liệt kê tên biến và giá trị minh họa, không chứa secret thật.
- Nếu cần thay đổi request/response hoặc quyền so với OpenAPI, thống nhất với người làm mobile/web và cập nhật tài liệu trước khi ghép code.

Phạm vi hiện tại là chạy và demo hệ thống cục bộ theo [PRD](<../Docs/[MayDay] Product Requirements Document.pdf>), chưa phải hướng dẫn triển khai production.
