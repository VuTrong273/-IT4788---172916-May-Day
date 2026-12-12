-- reset_demo_data.sql
-- XÓA dữ liệu demo để chạy lại 010 -> 012 -> 013 từ đầu.
-- KHÔNG đặt file này vào thư mục migrations và KHÔNG mount vào docker-entrypoint-initdb.d.
--
-- Xóa:  mọi tài khoản KHÔNG phải admin (bác sĩ, bệnh nhân...), hồ sơ staff/patient của họ,
--       toàn bộ bệnh án và dữ liệu đi kèm (câu trả lời, ảnh, UAS7, đơn thuốc, xét nghiệm,
--       đợt tổn thương), cùng chi nhánh/khoa/phòng demo do 010 tạo (và bộ "Cơ sở demo May Day" của bản seed cũ).
-- Giữ:  tài khoản admin, vai trò/quyền (001), mẫu phiếu (003), các bảng cấu hình.
--       File ảnh trong MinIO không bị xóa.
-- Đặt lại bộ đếm id của bệnh án về 1 để bệnh án mới đánh số lại từ #1.
BEGIN;

-- 1) Dữ liệu lâm sàng: TRUNCATE ... CASCADE tự xóa luôn các bảng phụ thuộc
--    (answers, answer_images, media_attachments, lesion_*, uas7_scores,
--     lab_*, prescriptions...) và đặt lại id về 1.
TRUNCATE TABLE medical_records RESTART IDENTITY CASCADE;

-- 2) Tài khoản: giữ lại admin, xóa phần còn lại
--    (staffs, patients, token_blacklist, uas7_push_subscriptions tự xóa theo)
DELETE FROM users
WHERE COALESCE(base_role(role_id), '') <> 'admin';

-- 3) Chi nhánh/khoa/phòng demo do 010 tạo
DELETE FROM rooms
WHERE department_id IN (
  SELECT d.department_id FROM departments d
  JOIN branches b ON b.branch_id = d.branch_id
  WHERE b.name = 'Cơ sở demo May Day' OR b.name LIKE 'May Day - %');
DELETE FROM departments
WHERE branch_id IN (SELECT branch_id FROM branches
                    WHERE name = 'Cơ sở demo May Day' OR name LIKE 'May Day - %');
DELETE FROM branches WHERE name = 'Cơ sở demo May Day' OR name LIKE 'May Day - %';

-- 4) Đặt lại bộ đếm user_id về sau id lớn nhất còn lại (admin)
SELECT setval(pg_get_serial_sequence('users', 'user_id'),
              COALESCE((SELECT max(user_id) FROM users), 1),
              EXISTS (SELECT 1 FROM users));

COMMIT;

-- Kiểm tra: chỉ còn admin, và không còn bệnh án
SELECT u.user_id, u.full_name, u.phone, r.name AS vai_tro
FROM users u JOIN roles r ON r.role_id = u.role_id
ORDER BY u.user_id;

SELECT count(*) AS so_benh_an_con_lai FROM medical_records;