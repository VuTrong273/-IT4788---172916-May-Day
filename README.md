# -IT4788---172916-May-Day

# May Day

May Day là ứng dụng chăm sóc sức khỏe đa nền tảng. Hai frontend phục vụ các vai trò khác nhau và dùng chung API backend:

- [`mobile/`](mobile/README.md): React Native + Expo Router. Một codebase chạy iOS, Android và có thể mở trên trình duyệt bằng Expo Web; ưu tiên luồng bệnh nhân và thao tác di động của nhân viên.
- [`web/`](web/README.md): React + TypeScript + Vite. Cổng làm việc trên desktop cho nhân viên và quản trị viên.
- `backend/`: API dùng chung cho hai frontend.
- `Database/` và `Docs/`: cấu trúc dữ liệu, use case và hợp đồng OpenAPI.

## Chạy frontend

Chạy app đa nền tảng:

```bash
cd mobile
npm ci
npm start
```

Quét QR bằng Expo Go để mở app trên điện thoại. Nhấn `w` trong terminal Expo để mở **bản web của app Expo**.

Chạy cổng nhân viên/admin:

```bash
cd web
npm ci
npm run dev
```

Đây là web React riêng, thường mở tại `http://localhost:5173`; Vite chuyển tiếp `/api` đến backend `http://localhost:3000`.

Phạm vi frontend và danh sách luồng đã/ chưa được backend hỗ trợ được mô tả tại [`Docs/PHAM_VI_FRONTEND.md`](Docs/PHAM_VI_FRONTEND.md).

## Sàng lọc "Báo động đỏ" (Bước 0)

Code tại [`backend/src/red-flag/`](backend/src/red-flag/). Màn hình đầu tiên khi mở app, chưa cần đăng nhập: bệnh nhân chọn các dấu hiệu nghi phản vệ, có ít nhất một dấu hiệu thì app báo động đỏ và cho gọi 115, không có thì chuyển sang đăng ký.

- `GET /api/v1/red-flag/config`: trả 4 dấu hiệu, số cấp cứu, câu cảnh báo và hướng dẫn sơ cứu.
- `POST /api/v1/red-flag/evaluate`: nhận `{ "answers": ["DYSPNEA"] }`, trả `result` (`red_flag` | `clear`) và `next_step` (`emergency` | `signup`).

**Mobile:** màn đăng nhập có thẻ **Sàng lọc “Báo động đỏ”** mở [`mobile/src/app/red-flag.tsx`](mobile/src/app/red-flag.tsx) (logic trong [`mobile/src/features/red-flag/`](mobile/src/features/red-flag/)). Luồng: 4 dấu hiệu → có dấu hiệu thì popup đỏ → màn cấp cứu gọi `tel:115` + hướng dẫn sơ cứu, dừng luồng; không có thì hỏi cấp/mạn (≥ 6 tuần) → khai báo bệnh án theo nhánh → form đăng ký → tự đăng nhập và mở phiếu khám đúng nhánh.

Khai báo theo nhánh ([`mobile/src/app/intake/`](mobile/src/app/intake/), nội dung ở [`intake-content.ts`](mobile/src/features/intake/intake-content.ts)): nhánh cấp có màn tư vấn A.0 → bản đồ 9 phần → A.1 thời gian diễn biến; nhánh mạn vào thẳng bản đồ 10 phần → B.1 chẩn đoán trước đó → B.2 số tuần và biểu hiện (B.3/B.4 ẩn hoặc hiện theo B.2). Các phần còn lại tạm có một câu hỏi tự do không bắt buộc (B.10 là tải tối đa 3 ảnh), nên phần nào cũng mở và điền được. **Chỉ có ở frontend**: app lưu tự động từng câu trả lời trên máy ([`intake-store.ts`](mobile/src/features/intake/intake-store.ts): `expo-sqlite/kv-store`, tắt app mở lại vẫn còn; bản web dùng `sessionStorage`, còn đến khi đóng tab), xoá sau khi đăng ký; chưa gửi máy chủ. Nếu không gọi được máy chủ trong 2,5 giây, app dùng nội dung và quy tắc đóng gói sẵn nên cảnh báo vẫn hiện khi mất mạng.

Cả hai API công khai, **không đọc/ghi database** và không cần migration. Nội dung nằm trong [`red-flag.content.ts`](backend/src/red-flag/red-flag.content.ts). Sau sàng lọc, app dùng lại các API có sẵn: `/auth/signup` (không dùng mã His) → `/auth/login` → `/medical_records/classify` → `POST /medical_records`. Hợp đồng chi tiết ở tag **Red Flag** trong [OpenAPI](<Docs/[MayDay] openapi.yaml>).

