-- 012_seed_prescriptions_and_labs.sql
-- Seed đơn thuốc + chỉ định xét nghiệm (+ kết quả) cho các bệnh án ĐÃ được tiếp nhận
-- (status = 'in_progress' hoặc 'completed'). Bệnh án 'pending' không có bác sĩ nên bị bỏ qua.
--
--   * Đơn thuốc: mỗi bệnh án tối đa 1 đơn (UNIQUE medical_record_id).
--       - Mẫu dưới 6 tuần (TPL_ACUTE_V1)   : 2 thuốc.
--       - Mẫu từ 6 tuần   (TPL_CHRONIC_V1) : 2 thuốc, liều theo dõi lâu hơn.
--   * Chỉ định xét nghiệm:
--       - Bệnh án 'completed'   : phiếu 'completed', mọi chỉ định đều đã có kết quả.
--       - Bệnh án 'in_progress' : phiếu 'in_progress', mới có kết quả chỉ định đầu tiên.
--       - Mẫu dưới 6 tuần: công thức máu, CRP, IgE tổng.
--       - Mẫu từ 6 tuần  : công thức máu, CRP, TSH, kháng thể kháng TPO.
--   * Chạy lại nhiều lần an toàn: bệnh án đã có đơn thì không thêm lại thuốc,
--     bệnh án đã có phiếu xét nghiệm thì không tạo thêm phiếu.
-- Đây là DỮ LIỆU MẪU để demo giao diện, không phải chỉ định điều trị thật.
BEGIN;

DO $$
DECLARE
  rec     RECORD;
  it      RECORD;
  doc     INTEGER;
  fallback_doc INTEGER;
  rx      INTEGER;
  lr      INTEGER;
  lit     INTEGER;
  kind    TEXT;
  done    BOOLEAN;
BEGIN
  SELECT u.user_id INTO fallback_doc
  FROM users u
  WHERE u.is_active = 1 AND base_role(u.role_id) = 'doctor'
  ORDER BY u.user_id LIMIT 1;

  FOR rec IN
    SELECT medical_record_id, assigned_doctor_id, status, template_id
    FROM medical_records
    WHERE status IN ('in_progress', 'completed')
    ORDER BY medical_record_id
  LOOP
    doc  := COALESCE(rec.assigned_doctor_id, fallback_doc);
    kind := CASE rec.template_id WHEN 'TPL_CHRONIC_V1' THEN 'C' ELSE 'A' END;

    -- 1) Đơn thuốc ---------------------------------------------------------
    rx := NULL;
    INSERT INTO prescriptions(medical_record_id, created_by, note)
    VALUES (rec.medical_record_id, doc,
            'Tái khám sau 2 tuần. Đến khám ngay nếu khó thở, sưng môi hoặc sưng họng.')
    ON CONFLICT (medical_record_id) DO NOTHING
    RETURNING prescription_id INTO rx;

    IF rx IS NOT NULL THEN
      IF kind = 'A' THEN
        INSERT INTO prescription_items(prescription_id, medicine_name, dosage, frequency, duration, instruction) VALUES
          (rx, 'Desloratadine 5 mg',        '1 viên/lần',          '1 lần/ngày, buổi tối', '14 ngày', 'Uống sau ăn, đều mỗi ngày kể cả khi hết ngứa.'),
          (rx, 'Kem dưỡng ẩm làm dịu da',   'Lượng vừa đủ',        '2 lần/ngày',           '14 ngày', 'Bôi lên vùng da ngứa, tránh gãi.');
      ELSE
        INSERT INTO prescription_items(prescription_id, medicine_name, dosage, frequency, duration, instruction) VALUES
          (rx, 'Levocetirizine 5 mg',       '1 viên/lần',          '1 lần/ngày, buổi tối', '4 tuần',  'Có thể tăng liều theo hướng dẫn của bác sĩ nếu chưa kiểm soát được triệu chứng.'),
          (rx, 'Kem dưỡng ẩm làm dịu da',   'Lượng vừa đủ',        '2 lần/ngày',           '4 tuần',  'Bôi lên vùng da ngứa, tránh nước quá nóng khi tắm.');
      END IF;
    END IF;

    -- 2) Chỉ định xét nghiệm + kết quả ------------------------------------
    IF NOT EXISTS (SELECT 1 FROM lab_requests WHERE medical_record_id = rec.medical_record_id) THEN
      INSERT INTO lab_requests(medical_record_id, requested_by, status, note)
      VALUES (rec.medical_record_id, doc,
              CASE rec.status WHEN 'completed' THEN 'completed' ELSE 'in_progress' END,
              'Xét nghiệm hỗ trợ tìm nguyên nhân và loại trừ bệnh kèm theo.')
      RETURNING lab_request_id INTO lr;

      FOR it IN
        SELECT * FROM (VALUES
          (1, 'B', 'Công thức máu', 'Tổng phân tích tế bào máu ngoại vi',
                   'Bạch cầu 7,2 G/L; bạch cầu ái toan 6% (tăng nhẹ); Hb 13,8 g/dL; tiểu cầu 260 G/L.',
                   'Chưa thấy bất thường đáng kể.'),
          (2, 'B', 'CRP', 'Định lượng CRP',
                   'CRP 2,1 mg/L (trong giới hạn bình thường).',
                   NULL),
          (3, 'A', 'IgE tổng', 'Định lượng IgE toàn phần huyết thanh',
                   'IgE tổng 285 IU/mL (tăng nhẹ).',
                   'Gợi ý cơ địa dị ứng, cần đối chiếu lâm sàng.'),
          (3, 'C', 'TSH', 'Định lượng TSH',
                   'TSH 2,4 mIU/L (trong giới hạn bình thường).',
                   NULL),
          (4, 'C', 'Kháng thể kháng TPO', 'Anti-TPO huyết thanh',
                   'Anti-TPO 18 IU/mL (âm tính).',
                   'Chưa gợi ý bệnh tự miễn tuyến giáp.')
        ) AS t(ord, applies, test_name, description, result_value, result_note)
        WHERE t.applies IN ('B', kind)
        ORDER BY t.ord
      LOOP
        INSERT INTO lab_request_items(lab_request_id, test_name, description)
        VALUES (lr, it.test_name, it.description)
        RETURNING lab_request_item_id INTO lit;

        -- 'completed': mọi chỉ định có kết quả; 'in_progress': chỉ chỉ định đầu tiên (ord = 1)
        done := (rec.status = 'completed') OR (it.ord = 1);
        IF done THEN
          INSERT INTO lab_results(lab_request_item_id, result_value, concluded_by, note)
          VALUES (lit, it.result_value, doc, it.result_note)
          ON CONFLICT (lab_request_item_id) DO NOTHING;
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END $$;

COMMIT;

-- Kiểm tra: số thuốc trong đơn của từng bệnh án
SELECT p.medical_record_id, p.prescription_id, count(i.prescription_item_id) AS so_thuoc
FROM prescriptions p
LEFT JOIN prescription_items i ON i.prescription_id = p.prescription_id
GROUP BY p.medical_record_id, p.prescription_id
ORDER BY p.medical_record_id;

-- Kiểm tra: phiếu xét nghiệm, số chỉ định và số kết quả
SELECT r.medical_record_id, r.status,
       count(DISTINCT i.lab_request_item_id) AS so_chi_dinh,
       count(DISTINCT res.lab_result_id)     AS so_ket_qua
FROM lab_requests r
LEFT JOIN lab_request_items i ON i.lab_request_id = r.lab_request_id
LEFT JOIN lab_results res     ON res.lab_request_item_id = i.lab_request_item_id
GROUP BY r.medical_record_id, r.status
ORDER BY r.medical_record_id;
