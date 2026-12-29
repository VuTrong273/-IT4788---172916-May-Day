# May Day Web V66

- Phạm vi: Doctor và Admin trong web/src. Giữ màu xanh May Day, route, API và quyền theo endpoint. Không thêm lịch hẹn vì web chưa có module này.
- Đã làm: sidebar theo nhóm quyền, tìm nhanh, dashboard theo vai trò, tiêu đề, bảng, biểu mẫu, trạng thái tải/lỗi, xác nhận quyền và tài khoản. Dùng data router của React Router để chặn rời phiếu chưa lưu. Giữ nội dung khi cập nhật theo dõi và hủy đăng xuất.
- Đã kiểm tra: npm run typecheck, npm run build và git diff --check trong web/src đạt. Web chưa có script lint.
- Chromium + Playwright với API mô phỏng ngoài mã ứng dụng: 8 trang Doctor và 11 trang Admin, mỗi trang ở 1920/1440/1280/1024/768/390 px. Lượt đo cuối không phát hiện tràn ngoài vùng cuộn hay lỗi console. Đã sửa tràn 44 px ở khung chờ tải bệnh án.
- Luồng đạt: chuyển đến đăng nhập, chặn trang thiếu quyền, tìm nhanh, lọc bệnh án, tra cứu bệnh nhân, bảo vệ phiếu, cập nhật theo dõi, hủy đăng xuất, phục hồi sau lỗi, menu di động, xác nhận khóa tài khoản, bàn phím ở cơ sở và phân quyền. Đã sửa bộ chọn kiểm thử nhóm nút cơ sở và chạy lại thành công.
- Đang làm: không còn chỉnh sửa trong lượt này. Chưa nghiệm thu với backend thật vì localhost:3000 và Docker không chạy. Cần kiểm tra đăng nhập, quyền, dữ liệu và ghi thực tế, các nhánh biểu mẫu phức tạp và WCAG đầy đủ. Không push/deploy.

## Thiết kế lại theo ảnh tham khảo
- Đã thay bố cục hai dashboard, thanh điều hướng và header. Thẻ chỉ số dẫn vào danh sách theo quyền. Biểu đồ 7/14 ngày tính theo ngày tạo đến ngày có hồ sơ mới nhất, tối đa 30 hồ sơ mỗi trạng thái. Tổng trên thẻ lấy từ API.
- Bản mới đã qua build, TypeScript, git diff --check và Chromium trên 6 chiều rộng cho 2 dashboard với API mô phỏng. Đã kiểm tra số liệu từng ngày, chọn khoảng thời gian và các luồng hồi quy sau khi sửa bộ chọn bảng trong bài test.
- Chưa nghiệm thu dữ liệu thật ở lượt này. Không đổi trang đăng nhập hay mobile Expo.
