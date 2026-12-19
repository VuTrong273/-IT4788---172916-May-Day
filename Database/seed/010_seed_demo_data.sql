-- 010_seed_demo_data.sql
-- GỘP 008 + 009 + 010 cũ thành một file. Seed dữ liệu demo đầy đủ:
--   * 3 chi nhánh (Hải Phòng, Hà Nội, Đà Nẵng), mỗi chi nhánh 2 khoa, mỗi khoa 2 phòng khám.
--   * 10 bác sĩ, mỗi bác sĩ gắn với 1 chi nhánh + khoa + phòng (bảng staffs).
--   * 100 bệnh nhân với tên tiếng Việt đa dạng (ghép họ + tên đệm + tên, không trùng nhau).
--   * 130 bệnh án: mỗi bệnh nhân 1 bệnh án hiện tại, riêng 30 bệnh nhân đầu có thêm 1 bệnh án cũ đã hoàn tất.
--       - 20 chờ tiếp nhận (pending), 60 đang khám (in_progress), 50 đã hoàn tất (completed, gồm 30 bệnh án cũ).
--       - Xen kẽ mẫu dưới 6 tuần (TPL_ACUTE_V1) và từ 6 tuần (TPL_CHRONIC_V1).
--   * MỌI bệnh án đều có đủ câu trả lời (phần bệnh nhân + phần bác sĩ) và 2 ảnh tổn thương.
--     Đổi fill_pending thành false (ở PHẦN 2) nếu muốn bệnh án pending chưa có phần bác sĩ điền.
--
-- MẬT KHẨU: mọi tài khoản dùng chung  Admin@123
--   Bác sĩ   : 0910000001 đến 0910000010
--   Bệnh nhân: 0920000001 đến 0920000100
--
-- Chạy SAU 000, 001, 003 đến 007 và TRƯỚC 012 (UAS7) và 013 (đơn thuốc, xét nghiệm).
-- Ảnh: dùng 2 file lesion-abdomen.jpg và lesion-arm.jpg, phải upload vào MinIO (bucket mayday-images).
-- Chạy lại nhiều lần an toàn: tài khoản trùng số điện thoại bị bỏ qua, bệnh nhân đã có bệnh án
-- thì không tạo thêm, câu trả lời dùng ON CONFLICT DO NOTHING.
BEGIN;

-- =====================================================================
-- PHẦN 1: chi nhánh, khoa, phòng, tài khoản, bệnh án
-- =====================================================================
DO $$
DECLARE
  pw_hash CONSTANT TEXT := '$2b$10$JaNPz4uygKMcL2/x3vtWO.gSp76Ll8u77sv4CZFe74rYDahrpDzlW';
  r_doctor  INTEGER;
  r_patient INTEGER;
  b   RECORD;
  dpt RECORD;
  d   RECORD;
  p   RECORD;
  bid INTEGER;
  did INTEGER;
  rid INTEGER;
  i   INTEGER;
  doc_id INTEGER;
  st  TEXT;
  tpl TEXT;
  -- Ghép tên: họ (13) x tên đệm (7) x tên (11) -> 100 bệnh nhân đầu không trùng tên nhau
  a_surname  TEXT[] := ARRAY['Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Vũ','Võ','Đặng','Bùi','Đỗ','Hồ'];
  a_mid_m    TEXT[] := ARRAY['Văn','Minh','Quang','Đức','Hải','Gia','Anh'];
  a_mid_f    TEXT[] := ARRAY['Thị','Thùy','Ngọc','Thanh','Kim','Phương','Mai'];
  a_given_m  TEXT[] := ARRAY['Long','Khôi','Huy','Tùng','Cường','Tâm','Hiếu','Nam','Phong','Dũng','Khang'];
  a_given_f  TEXT[] := ARRAY['Anh','Trang','Linh','Hà','Ngân','Nhung','Diệp','Thảo','Hương','Lan','Vy'];
  a_career   TEXT[] := ARRAY['Kỹ sư phần mềm','Nhân viên ngân hàng','Tài xế','Giáo viên','Nhân viên IT','Kế toán',
                             'Kinh doanh tự do','Điều dưỡng','Công nhân','Nhân viên văn phòng','Dược sĩ','Nông dân'];
BEGIN
  SELECT role_id INTO r_doctor  FROM roles WHERE name = 'doctor';
  SELECT role_id INTO r_patient FROM roles WHERE name = 'patient';
  IF r_doctor IS NULL OR r_patient IS NULL THEN
    RAISE EXCEPTION 'Chưa có vai trò doctor/patient. Hãy chạy 001_Seed_RBAC.sql trước.';
  END IF;

  -- 1) Chi nhánh -> khoa -> phòng khám
  FOR b IN SELECT * FROM (VALUES
    ('May Day - Cơ sở Hải Phòng', '12 Lạch Tray, Ngô Quyền, Hải Phòng',    '02253000001'),
    ('May Day - Cơ sở Hà Nội',    '85 Nguyễn Chí Thanh, Đống Đa, Hà Nội',  '02430000002'),
    ('May Day - Cơ sở Đà Nẵng',   '120 Nguyễn Văn Linh, Hải Châu, Đà Nẵng', '02363000003')
  ) AS t(name, address, phone)
  LOOP
    SELECT branch_id INTO bid FROM branches WHERE name = b.name LIMIT 1;
    IF bid IS NULL THEN
      INSERT INTO branches(name, address, phone) VALUES (b.name, b.address, b.phone)
      RETURNING branch_id INTO bid;
    END IF;

    FOR dpt IN SELECT * FROM (VALUES
      ('Khoa Da liễu',                     'Khám và điều trị bệnh da, mề đay'),
      ('Khoa Dị ứng - Miễn dịch lâm sàng', 'Khám dị ứng và miễn dịch lâm sàng')
    ) AS t(name, descr)
    LOOP
      SELECT department_id INTO did FROM departments
      WHERE name = dpt.name AND branch_id = bid LIMIT 1;
      IF did IS NULL THEN
        INSERT INTO departments(name, description, branch_id) VALUES (dpt.name, dpt.descr, bid)
        RETURNING department_id INTO did;
      END IF;

      FOR i IN 1..2 LOOP
        SELECT room_id INTO rid FROM rooms
        WHERE name = 'Phòng khám ' || i AND department_id = did LIMIT 1;
        IF rid IS NULL THEN
          INSERT INTO rooms(name, description, department_id)
          VALUES ('Phòng khám ' || i, dpt.name || ' - phòng ' || i, did);
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;

  -- 2) Bác sĩ + hồ sơ nhân viên (chi nhánh, khoa, phòng)
  FOR d IN SELECT * FROM (VALUES
    ('Nguyễn Thị Lan Hương', '0910000001', 'female', 'May Day - Cơ sở Hải Phòng', 'Khoa Da liễu',                     'Phòng khám 1'),
    ('Trần Quốc Bảo',        '0910000002', 'male',   'May Day - Cơ sở Hải Phòng', 'Khoa Dị ứng - Miễn dịch lâm sàng', 'Phòng khám 1'),
    ('Lê Thị Thanh Mai',     '0910000003', 'female', 'May Day - Cơ sở Hà Nội',    'Khoa Da liễu',                     'Phòng khám 1'),
    ('Phạm Văn Hải',         '0910000004', 'male',   'May Day - Cơ sở Hà Nội',    'Khoa Dị ứng - Miễn dịch lâm sàng', 'Phòng khám 2'),
    ('Đỗ Thị Thu Hiền',      '0910000005', 'female', 'May Day - Cơ sở Đà Nẵng',   'Khoa Da liễu',                     'Phòng khám 1'),
    ('Vũ Đình Khang',        '0910000006', 'male',   'May Day - Cơ sở Đà Nẵng',   'Khoa Dị ứng - Miễn dịch lâm sàng', 'Phòng khám 1'),
    ('Hoàng Minh Tuấn',      '0910000007', 'male',   'May Day - Cơ sở Hải Phòng', 'Khoa Da liễu',                     'Phòng khám 2'),
    ('Phan Thị Ngọc Lan',    '0910000008', 'female', 'May Day - Cơ sở Hải Phòng', 'Khoa Dị ứng - Miễn dịch lâm sàng', 'Phòng khám 2'),
    ('Bùi Quốc Việt',        '0910000009', 'male',   'May Day - Cơ sở Hà Nội',    'Khoa Da liễu',                     'Phòng khám 2'),
    ('Đặng Thị Hồng Vân',    '0910000010', 'female', 'May Day - Cơ sở Đà Nẵng',   'Khoa Da liễu',                     'Phòng khám 2')
  ) AS t(full_name, phone, gender, branch_name, dept_name, room_name)
  LOOP
    INSERT INTO users(full_name, phone, password_hash, gender, role_id)
    VALUES (d.full_name, d.phone, pw_hash, d.gender, r_doctor)
    ON CONFLICT (phone) DO NOTHING;

    INSERT INTO staffs(user_id, branch_id, department_id, room_id)
    SELECT u.user_id, br.branch_id, dp.department_id, rm.room_id
    FROM users u
    JOIN branches br    ON br.name = d.branch_name
    JOIN departments dp ON dp.branch_id = br.branch_id AND dp.name = d.dept_name
    JOIN rooms rm       ON rm.department_id = dp.department_id AND rm.name = d.room_name
    WHERE u.phone = d.phone
    ON CONFLICT (user_id) DO NOTHING;
  END LOOP;

  -- 3) Bệnh nhân (100 người)
  FOR p IN
    SELECT g.n,
           a_surname[(g.n % 13) + 1] || ' '
             || CASE WHEN g.n % 2 = 1 THEN a_mid_m[(g.n % 7) + 1]    ELSE a_mid_f[(g.n % 7) + 1]    END || ' '
             || CASE WHEN g.n % 2 = 1 THEN a_given_m[(g.n % 11) + 1] ELSE a_given_f[(g.n % 11) + 1] END AS full_name,
           '092' || lpad(g.n::text, 7, '0')                          AS phone,
           CASE WHEN g.n % 2 = 1 THEN 'male' ELSE 'female' END       AS gender,
           1965 + ((g.n * 7) % 38)                                   AS yob,
           a_career[(g.n % 12) + 1]                                  AS career
    FROM generate_series(1, 100) AS g(n)
  LOOP
    INSERT INTO users(full_name, phone, password_hash, gender, role_id)
    VALUES (p.full_name, p.phone, pw_hash, p.gender, r_patient)
    ON CONFLICT (phone) DO NOTHING;

    INSERT INTO patients(user_id, year_of_birth, career, ethnic, commune_address, city_address, first_visit)
    SELECT u.user_id, p.yob, p.career, 'Kinh',
           (ARRAY['Phường Lạch Tray', 'Phường Nguyễn Trãi', 'Phường Hải Châu'])[(p.n % 3) + 1],
           (ARRAY['Hải Phòng', 'Hà Nội', 'Đà Nẵng'])[(p.n % 3) + 1],
           now() - make_interval(days => 30 + p.n)
    FROM users u WHERE u.phone = p.phone AND u.role_id = r_patient
    ON CONFLICT (user_id) DO NOTHING;
  END LOOP;

  -- 4) Bệnh án (chỉ tạo cho bệnh nhân chưa có bệnh án nào)
  FOR p IN
    SELECT u.user_id, right(u.phone, 7)::int AS n
    FROM users u
    WHERE u.phone BETWEEN '0920000001' AND '0920000100' AND u.role_id = r_patient
    ORDER BY u.phone
  LOOP
    IF EXISTS (SELECT 1 FROM medical_records WHERE patient_id = p.user_id) THEN
      CONTINUE;
    END IF;

    SELECT u.user_id INTO doc_id FROM users u WHERE u.phone = '091' || lpad(((p.n % 10) + 1)::text, 7, '0');
    st  := CASE p.n % 5 WHEN 1 THEN 'pending' WHEN 4 THEN 'completed' ELSE 'in_progress' END;
    tpl := CASE WHEN p.n % 2 = 0 THEN 'TPL_CHRONIC_V1' ELSE 'TPL_ACUTE_V1' END;

    -- Bệnh án cũ đã hoàn tất (lịch sử khám) cho 30 bệnh nhân đầu
    IF p.n <= 30 THEN
      INSERT INTO medical_records(patient_id, assigned_doctor_id, created_by, template_id, status, completed_at, created_at)
      VALUES (p.user_id, doc_id, doc_id, 'TPL_ACUTE_V1', 'completed',
              now() - interval '74 days', now() - interval '75 days');
    END IF;

    INSERT INTO medical_records(patient_id, assigned_doctor_id, created_by, template_id, status, completed_at)
    VALUES (p.user_id,
            CASE WHEN st = 'pending' THEN NULL ELSE doc_id END,
            doc_id, tpl, st,
            CASE WHEN st = 'completed' THEN now() END);
  END LOOP;
END $$;

-- =====================================================================
-- PHẦN 2: câu trả lời đầy đủ + 2 ảnh cho MỌI bệnh án của 100 bệnh nhân trên
-- =====================================================================
DO $$
DECLARE
  -- true : bệnh án pending cũng có phần bác sĩ điền (mọi bệnh án đều đầy đủ)
  -- false: bệnh án pending chỉ có phần bệnh nhân điền (đúng luồng thực tế hơn)
  fill_pending CONSTANT BOOLEAN := true;

  a_reason  TEXT[] := ARRAY[
    'Nổi mẩn đỏ khắp người, ngứa nhiều về đêm.',
    'Nổi các mảng sưng đỏ ở tay và chân, ngứa rát từng đợt.',
    'Ngứa và nổi sảng phù sau khi ăn, nghi liên quan thức ăn.',
    'Nổi mề đay tái đi tái lại, thuốc kháng histamin chỉ đỡ tạm thời.',
    'Nổi mẩn ở lưng và bụng, kèm cảm giác nóng rát.',
    'Nổi sảng phù nhiều lần trong ngày, ảnh hưởng công việc.'];
  a_duration TEXT[] := ARRAY[
    'Khoảng 1-2 giờ thì mờ, không để lại vết.',
    'Từ 3-4 giờ, nốt cũ mờ thì nốt mới nổi.',
    'Dưới 24 giờ, mờ dần mà không để lại sẹo.',
    'Khoảng 30 phút đến 1 giờ rồi tự mất.',
    'Khoảng 5-6 giờ, có lúc kéo dài hơn khi gãi.'];
  a_location TEXT[] := ARRAY[
    'Lưng, bụng và hai cánh tay.',
    'Cổ, ngực và hai đùi.',
    'Mặt, cổ và hai bàn tay.',
    'Hai cẳng chân và bàn chân.',
    'Toàn thân, nhiều ở thân mình.',
    'Vùng eo, mông và mặt trong đùi.'];
  a_swelling TEXT[] := ARRAY[
    'Sưng môi và mí mắt buổi sáng, tự giảm sau vài giờ.',
    'Sưng mu bàn tay, không đau, hết sau nửa ngày.',
    'Sưng quanh mắt hai bên sau khi nổi mề đay.',
    'Phù nhẹ môi dưới, không khó nuốt, không khó thở.'];
  a_history TEXT[] := ARRAY[
    'Không có bệnh nền. Không dị ứng thuốc đã biết.',
    'Viêm mũi dị ứng. Đang dùng thuốc xịt mũi khi cần.',
    'Dị ứng hải sản. Không dùng thuốc thường xuyên.',
    'Hen nhẹ thời thơ ấu. Không dùng thuốc hiện tại.',
    'Viêm dạ dày. Thỉnh thoảng dùng thuốc giảm axit.',
    'Tăng huyết áp nhẹ, đang dùng một thuốc hạ áp.'];
  a_triggers TEXT[] := ARRAY[
    'Nổi nhiều khi căng thẳng, thức khuya.',
    'Nổi sau khi ăn hải sản hoặc đồ cay nóng.',
    'Nổi nhiều khi trời nóng hoặc ra mồ hôi.',
    'Nổi sau khi tắm nước lạnh hoặc thay đổi thời tiết.',
    'Nổi sau khi uống rượu bia.',
    'Chưa xác định được yếu tố khởi phát rõ ràng.'];
  a_prev_rx TEXT[] := ARRAY[
    'Chưa dùng thuốc.',
    'Đã tự uống cetirizine, giảm ngứa một phần.',
    'Đã dùng loratadine 1 tuần, vẫn tái phát.',
    'Đã dùng thuốc kháng histamin và bôi kem dịu da, đỡ ít.',
    'Đã uống thuốc theo đơn nơi khác, chưa rõ tên thuốc, đáp ứng kém.',
    'Đã dùng fexofenadine, đỡ nhưng quên liều thì nổi lại.'];
  a_impact TEXT[] := ARRAY[
    'Ngứa về đêm làm khó ngủ.',
    'Ngứa làm khó tập trung khi làm việc.',
    'Ít ảnh hưởng, chỉ khó chịu khi nổi nhiều.',
    'Mất ngủ vài đêm mỗi tuần, ban ngày mệt.',
    'Ngại giao tiếp vì nổi ở mặt và tay.',
    'Hạn chế vận động vì nóng và ngứa.'];
  a_symptoms TEXT[] := ARRAY[
    '["wheals","itch"]', '["wheals","itch","swelling"]', '["wheals"]', '["itch","swelling"]'];
  a_exam TEXT[] := ARRAY[
    'Sảng phù đỏ, ranh giới rõ, 1-3 cm rải rác thân mình. Dấu da vẽ nổi (+).',
    'Sảng phù hồng, kích thước 0,5-2 cm ở tay và chân. Không phù mạch.',
    'Sảng phù nổi gờ, nhiều ở lưng và bụng. Không khó thở, huyết áp bình thường.',
    'Mảng sảng phù lan tỏa, kèm vết trầy xước do gãi. Không thở rít.',
    'Sảng phù rải rác, phù nhẹ môi. Họng bình thường, không khó thở.'];
  a_diag_a TEXT[] := ARRAY[
    'Mề đay cấp, nghi liên quan thực phẩm.',
    'Mề đay cấp sau nhiễm siêu vi đường hô hấp.',
    'Mề đay cấp, chưa rõ nguyên nhân.',
    'Mề đay cấp kèm phù mạch nhẹ.'];
  a_diag_c TEXT[] := ARRAY[
    'Mề đay mạn tự phát, cần theo dõi UAS7.',
    'Mề đay mạn tự phát kèm phù mạch.',
    'Mề đay mạn, có yếu tố cảm ứng do nhiệt.',
    'Mề đay mạn tự phát, đáp ứng một phần với kháng histamin.'];
  a_invest TEXT[] := ARRAY[
    'Chưa cần xét nghiệm ngay, theo dõi diễn tiến.',
    'Đề nghị công thức máu, CRP.',
    'Đề nghị công thức máu, CRP, TSH và kháng thể kháng giáp.',
    'Cân nhắc IgE tổng hoặc IgE đặc hiệu nếu tái phát.'];
  a_plan TEXT[] := ARRAY[
    'Kháng histamin H1 thế hệ 2 mỗi ngày, tránh yếu tố khởi phát, ghi điểm UAS7 hằng ngày.',
    'Kháng histamin H1 thế hệ 2, có thể tăng liều theo đáp ứng. Đến khám ngay nếu khó thở hoặc sưng họng.',
    'Dùng thuốc đều đặn, dưỡng ẩm da, tránh tắm nước nóng, tái khám sau 2 tuần.',
    'Theo dõi triệu chứng tại nhà, ghi nhật ký yếu tố khởi phát và điểm UAS7.'];
  a_photo TEXT[] := ARRAY[
    'Ảnh tổn thương vùng tay.', 'Ảnh tổn thương vùng lưng và bụng.',
    'Ảnh tổn thương vùng chân.', 'Ảnh tổn thương vùng mặt và cổ.'];

  rec    RECORD;
  src    RECORD;
  pfx    TEXT;
  idx    INTEGER;
  sym    TEXT;
  freq   TEXT;
  doc    INTEGER;
  fallback_doc INTEGER;
  opt_id INTEGER;
  aid    INTEGER;
  att    INTEGER;
  imgpath TEXT;
BEGIN
  SELECT u.user_id INTO fallback_doc FROM users u
  WHERE u.is_active = 1 AND base_role(u.role_id) = 'doctor' ORDER BY u.user_id LIMIT 1;

  FOR rec IN
    SELECT mr.medical_record_id AS id, mr.patient_id AS pat, mr.assigned_doctor_id AS doc_id,
           mr.created_by, mr.status, mr.template_id
    FROM medical_records mr
    JOIN users u ON u.user_id = mr.patient_id
    WHERE u.phone BETWEEN '0920000001' AND '0920000100'
    ORDER BY mr.medical_record_id
  LOOP
    idx := rec.id;
    pfx := CASE rec.template_id WHEN 'TPL_CHRONIC_V1' THEN 'UC' ELSE 'UA' END;
    doc := COALESCE(rec.doc_id, rec.created_by, fallback_doc);
    sym := a_symptoms[(idx % 4) + 1];
    freq := CASE WHEN pfx = 'UA'
                 THEN (ARRAY['daily', 'recurrent', 'first'])[(idx % 3) + 1]
                 ELSE (ARRAY['daily', 'recurrent'])[(idx % 2) + 1] END;

    -- Phần bệnh nhân: text / textarea / date
    INSERT INTO answers(medical_record_id, question_id, answer_text, answered_by)
    SELECT rec.id, pfx || '_' || v.k, v.txt, rec.pat
    FROM (VALUES
      ('REASON',      a_reason[(idx % array_length(a_reason, 1)) + 1]),
      ('ONSET',       (current_date - CASE pfx WHEN 'UA' THEN 2 + ((idx * 3) % 33)
                                               ELSE 45 + ((idx * 7) % 120) END)::text),
      ('DURATION',    a_duration[(idx % array_length(a_duration, 1)) + 1]),
      ('LOCATION',    a_location[(idx % array_length(a_location, 1)) + 1]),
      ('HISTORY',     a_history[(idx % array_length(a_history, 1)) + 1]),
      ('TRIGGERS',    a_triggers[(idx % array_length(a_triggers, 1)) + 1]),
      ('PREVIOUS_RX', a_prev_rx[(idx % array_length(a_prev_rx, 1)) + 1]),
      ('IMPACT',      a_impact[(idx % array_length(a_impact, 1)) + 1])
    ) AS v(k, txt)
    ON CONFLICT (medical_record_id, question_id) DO NOTHING;

    -- Radio: tần suất
    SELECT option_id INTO opt_id FROM question_options
    WHERE question_id = pfx || '_FREQUENCY' AND option_value = freq;

    INSERT INTO answers(medical_record_id, question_id, question_option_id, answer_text, answered_by)
    VALUES (rec.id, pfx || '_FREQUENCY', opt_id, freq, rec.pat)
    ON CONFLICT (medical_record_id, question_id) DO NOTHING;

    -- Checkbox: triệu chứng (+ câu con về sưng/phù nếu có chọn)
    INSERT INTO answers(medical_record_id, question_id, answer_value, answered_by)
    VALUES (rec.id, pfx || '_SYMPTOMS', sym::jsonb, rec.pat)
    ON CONFLICT (medical_record_id, question_id) DO NOTHING;

    IF sym::jsonb ? 'swelling' THEN
      INSERT INTO answers(medical_record_id, question_id, answer_text, answered_by)
      VALUES (rec.id, pfx || '_SWELLING', a_swelling[(idx % array_length(a_swelling, 1)) + 1], rec.pat)
      ON CONFLICT (medical_record_id, question_id) DO NOTHING;
    END IF;

    -- Phần bác sĩ điền
    IF rec.status <> 'pending' OR fill_pending THEN
      INSERT INTO answers(medical_record_id, question_id, answer_text, answered_by)
      SELECT rec.id, pfx || '_' || v.k, v.txt, doc
      FROM (VALUES
        ('EXAM',          a_exam[(idx % array_length(a_exam, 1)) + 1]),
        ('DIAGNOSIS',     CASE pfx WHEN 'UA' THEN a_diag_a[(idx % array_length(a_diag_a, 1)) + 1]
                                   ELSE a_diag_c[(idx % array_length(a_diag_c, 1)) + 1] END),
        ('INVESTIGATION', a_invest[(idx % array_length(a_invest, 1)) + 1]),
        ('PLAN',          a_plan[(idx % array_length(a_plan, 1)) + 1]),
        ('FOLLOWUP',      (current_date + (7 + (idx % 14)))::text)
      ) AS v(k, txt)
      ON CONFLICT (medical_record_id, question_id) DO NOTHING;
    END IF;

    -- Ảnh tổn thương: MỌI bệnh án đều có 2 ảnh (dùng 2 file đã upload trong MinIO)
    INSERT INTO answers(medical_record_id, question_id, answer_text, answered_by)
    VALUES (rec.id, pfx || '_PHOTO', a_photo[(idx % array_length(a_photo, 1)) + 1], rec.pat)
    ON CONFLICT (medical_record_id, question_id) DO NOTHING;

    SELECT answer_id INTO aid FROM answers
    WHERE medical_record_id = rec.id AND question_id = pfx || '_PHOTO';

    FOR imgpath IN SELECT unnest(ARRAY['lesion-abdomen.jpg', 'lesion-arm.jpg'])
    LOOP
      SELECT * INTO src FROM media_attachments
      WHERE file_path = imgpath ORDER BY attachment_id LIMIT 1;

      att := NULL;
      SELECT attachment_id INTO att FROM media_attachments
      WHERE file_path = imgpath AND medical_record_id = rec.id;

      IF att IS NULL THEN
        INSERT INTO media_attachments(user_id, medical_record_id, question_id,
                                      file_path, file_url, file_name, file_type, file_size, media_type, category)
        VALUES (rec.pat, rec.id, pfx || '_PHOTO', imgpath,
                COALESCE(src.file_url, 'https://picsum.photos/seed/' || imgpath || '/800/600'),
                imgpath, COALESCE(src.file_type, 'image/jpeg'),
                COALESCE(src.file_size, 0), 'image', 'lesion')
        RETURNING attachment_id INTO att;
      END IF;

      INSERT INTO answer_images(answer_id, attachment_id)
      VALUES (aid, att)
      ON CONFLICT (answer_id, attachment_id) DO NOTHING;
    END LOOP;
  END LOOP;
END $$;

COMMIT;

-- Kiểm tra 1: bác sĩ và nơi công tác (phải ra 10 dòng)
SELECT u.full_name, b.name AS chi_nhanh, d.name AS khoa, r.name AS phong
FROM staffs s
JOIN users u        ON u.user_id = s.user_id
JOIN branches b     ON b.branch_id = s.branch_id
JOIN departments d  ON d.department_id = s.department_id
LEFT JOIN rooms r   ON r.room_id = s.room_id
WHERE u.phone BETWEEN '0910000001' AND '0910000010'
ORDER BY b.name, d.name, u.full_name;

-- Kiểm tra 2: số bệnh án theo trạng thái (20 pending, 60 in_progress, 50 completed)
SELECT mr.status, count(*) AS so_benh_an
FROM medical_records mr JOIN users u ON u.user_id = mr.patient_id
WHERE u.phone BETWEEN '0920000001' AND '0920000100'
GROUP BY mr.status ORDER BY mr.status;

-- Kiểm tra 3: gom nhóm theo số câu trả lời và số ảnh
-- (mọi bệnh án phải có 16 hoặc 17 câu trả lời và đúng 2 ảnh; tổng cộng 130 bệnh án)
SELECT x.so_cau_tra_loi, x.so_anh, count(*) AS so_benh_an
FROM (
  SELECT mr.medical_record_id,
         (SELECT count(*) FROM answers a WHERE a.medical_record_id = mr.medical_record_id) AS so_cau_tra_loi,
         (SELECT count(*) FROM answer_images ai JOIN answers a ON a.answer_id = ai.answer_id
           WHERE a.medical_record_id = mr.medical_record_id) AS so_anh
  FROM medical_records mr JOIN users u ON u.user_id = mr.patient_id
  WHERE u.phone BETWEEN '0920000001' AND '0920000100'
) x
GROUP BY x.so_cau_tra_loi, x.so_anh
ORDER BY 1, 2;