-- 011_seed_uas7_scores.sql
-- Seed điểm UAS7 của 14 ngày gần nhất (từ 13 ngày trước đến HÔM NAY) cho mỗi bệnh nhân.
-- Vì đã có điểm hôm nay nên bệnh nhân sẽ thấy "Ngày này đã có điểm"; muốn thử nút "Gửi điểm UAS7" thì chọn ngày khác.
--
-- Bệnh án gắn điểm: ưu tiên bệnh án "in_progress" mới nhất của bệnh nhân,
-- nếu không có thì lấy bệnh án "completed" mới nhất. Bệnh nhân chỉ có bệnh án "pending" thì bị bỏ qua.
-- Mỗi bệnh nhân được gán một trong 5 diễn tiến (xoay vòng):
--   1) Đang cải thiện   2) Còn nặng/vừa kéo dài   3) Kiểm soát tốt
--   4) Đang nặng lên    5) Dao động lúc nặng lúc nhẹ
-- Chạy lại nhiều lần an toàn: cặp (bệnh nhân, ngày) đã có điểm thì không bị ghi đè.
-- Cột daily_score tự tính (iss7 + hss7), không insert.
BEGIN;

DO $$
DECLARE
  -- Mỗi chuỗi có 14 chữ số, vị trí 1 là ngày xa nhất, vị trí 14 là hôm nay.
  iss_arr TEXT[] := ARRAY['33322222111101', '22322322232222', '10110100100100', '01111222223333', '12021302120312'];
  hss_arr TEXT[] := ARRAY['32322211111000', '22221222221222', '11010010001000', '00111122222333', '21012031021201'];
  pr      RECORD;
  n       INTEGER := 0;
  k       INTEGER;
  i       INTEGER;
BEGIN
  FOR pr IN
    SELECT DISTINCT ON (mr.patient_id) mr.patient_id, mr.medical_record_id
    FROM medical_records mr
    WHERE mr.status IN ('in_progress', 'completed')
    ORDER BY mr.patient_id, (mr.status = 'in_progress') DESC, mr.created_at DESC, mr.medical_record_id DESC
  LOOP
    k := (n % 5) + 1;
    n := n + 1;

    FOR i IN 0..13 LOOP
      INSERT INTO uas7_scores(patient_id, medical_record_id, score_date, iss7, hss7, note)
      VALUES (
        pr.patient_id,
        pr.medical_record_id,
        current_date - 13 + i,
        substr(iss_arr[k], i + 1, 1)::smallint,
        substr(hss_arr[k], i + 1, 1)::smallint,
        CASE i
          WHEN 2  THEN 'Nổi nhiều hơn sau bữa tối.'
          WHEN 8  THEN 'Ngứa giảm sau khi uống thuốc đều.'
          WHEN 12 THEN 'Ngủ ngon hơn, ít nổi vào ban đêm.'
          ELSE NULL
        END
      )
      ON CONFLICT (patient_id, score_date) DO NOTHING;
    END LOOP;
  END LOOP;

  IF n = 0 THEN
    RAISE NOTICE 'Không có bệnh nhân nào có bệnh án in_progress/completed: chưa seed điểm UAS7.';
  END IF;
END $$;

COMMIT;

-- Kiểm tra: số ngày đã có điểm và tổng điểm 7 ngày gần nhất của từng bệnh nhân (tối đa 42)
SELECT u.full_name,
       s.patient_id,
       count(*)                                                        AS so_ngay,
       sum(s.daily_score) FILTER (WHERE s.score_date >= current_date - 6) AS tong_7_ngay_gan_nhat
FROM uas7_scores s
JOIN users u ON u.user_id = s.patient_id
GROUP BY u.full_name, s.patient_id
ORDER BY s.patient_id;
