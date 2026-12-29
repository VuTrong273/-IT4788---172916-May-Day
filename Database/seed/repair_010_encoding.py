"""Build a UTF-8 SQL repair for text damaged while piping seed 010 to Docker.

Usage: python Database/seed/repair_010_encoding.py Database/seed/repair_010_encoding.sql
Copy the resulting file with `docker cp`, then run `psql -f` inside the container.
"""

from pathlib import Path
import re
import sys


source = Path(__file__).with_name("010_seed_demo_data.sql").read_text(encoding="utf-8")
names = (
    "surname", "mid_m", "mid_f", "given_m", "given_f", "career",
    "reason", "duration", "location", "swelling", "history", "triggers",
    "prev_rx", "impact", "exam", "diag_a", "diag_c", "invest", "plan", "photo",
)
declarations = []
for name in names:
    match = re.search(rf"(?ms)^  a_{name}\s+TEXT\[\]\s*:=\s*ARRAY\[.*?\];", source)
    if not match:
        raise SystemExit(f"Missing seed array: a_{name}")
    declarations.append(match.group(0))

sql = """BEGIN;

-- Restore only demo values containing literal replacement question marks.
DO $$
DECLARE
""" + "\n".join(declarations) + """
  item RECORD;
  n INTEGER;
  idx INTEGER;
  pfx TEXT;
  expected TEXT;
BEGIN
  FOR item IN SELECT user_id, phone FROM users
              WHERE phone BETWEEN '0920000001' AND '0920000100'
                AND full_name LIKE '%?%'
  LOOP
    n := right(item.phone, 7)::integer;
    UPDATE users SET full_name =
      a_surname[(n % 13) + 1] || ' ' ||
      CASE WHEN n % 2 = 1 THEN a_mid_m[(n % 7) + 1] ELSE a_mid_f[(n % 7) + 1] END || ' ' ||
      CASE WHEN n % 2 = 1 THEN a_given_m[(n % 11) + 1] ELSE a_given_f[(n % 11) + 1] END
    WHERE user_id = item.user_id;
  END LOOP;

  FOR item IN SELECT u.user_id, u.phone FROM users u JOIN patients p ON p.user_id=u.user_id
              WHERE u.phone BETWEEN '0920000001' AND '0920000100'
                AND (p.career LIKE '%?%' OR p.ethnic LIKE '%?%'
                  OR p.commune_address LIKE '%?%' OR p.city_address LIKE '%?%')
  LOOP
    n := right(item.phone, 7)::integer;
    UPDATE patients SET career=a_career[(n % 12) + 1], ethnic='Kinh',
      commune_address=(ARRAY['Phường Lạch Tray','Phường Nguyễn Trãi','Phường Hải Châu'])[(n % 3) + 1],
      city_address=(ARRAY['Hải Phòng','Hà Nội','Đà Nẵng'])[(n % 3) + 1]
    WHERE user_id=item.user_id;
  END LOOP;

  FOR item IN SELECT a.answer_id, a.question_id, mr.medical_record_id, mr.template_id
              FROM answers a JOIN medical_records mr USING (medical_record_id)
              JOIN users u ON u.user_id=mr.patient_id
              WHERE u.phone BETWEEN '0920000001' AND '0920000100'
                AND a.answer_text LIKE '%?%'
  LOOP
    idx := item.medical_record_id;
    pfx := CASE item.template_id WHEN 'TPL_CHRONIC_V1' THEN 'UC' ELSE 'UA' END;
    expected := CASE item.question_id
      WHEN pfx || '_REASON' THEN a_reason[(idx % array_length(a_reason,1)) + 1]
      WHEN pfx || '_DURATION' THEN a_duration[(idx % array_length(a_duration,1)) + 1]
      WHEN pfx || '_LOCATION' THEN a_location[(idx % array_length(a_location,1)) + 1]
      WHEN pfx || '_SWELLING' THEN a_swelling[(idx % array_length(a_swelling,1)) + 1]
      WHEN pfx || '_HISTORY' THEN a_history[(idx % array_length(a_history,1)) + 1]
      WHEN pfx || '_TRIGGERS' THEN a_triggers[(idx % array_length(a_triggers,1)) + 1]
      WHEN pfx || '_PREVIOUS_RX' THEN a_prev_rx[(idx % array_length(a_prev_rx,1)) + 1]
      WHEN pfx || '_IMPACT' THEN a_impact[(idx % array_length(a_impact,1)) + 1]
      WHEN pfx || '_EXAM' THEN a_exam[(idx % array_length(a_exam,1)) + 1]
      WHEN pfx || '_DIAGNOSIS' THEN CASE pfx WHEN 'UA' THEN a_diag_a[(idx % array_length(a_diag_a,1)) + 1]
        ELSE a_diag_c[(idx % array_length(a_diag_c,1)) + 1] END
      WHEN pfx || '_INVESTIGATION' THEN a_invest[(idx % array_length(a_invest,1)) + 1]
      WHEN pfx || '_PLAN' THEN a_plan[(idx % array_length(a_plan,1)) + 1]
      WHEN pfx || '_PHOTO' THEN a_photo[(idx % array_length(a_photo,1)) + 1]
      ELSE NULL END;
    IF expected IS NOT NULL THEN
      UPDATE answers SET answer_text=expected WHERE answer_id=item.answer_id;
    END IF;
  END LOOP;
END $$;

UPDATE users u SET full_name=names.full_name
FROM (VALUES
  ('0910000007','Hoàng Minh Tuấn'),
  ('0910000008','Phan Thị Ngọc Lan'),
  ('0910000009','Bùi Quốc Việt'),
  ('0910000010','Đặng Thị Hồng Vân')
) AS names(phone,full_name)
WHERE u.phone=names.phone AND u.full_name LIKE '%?%';

-- Reconnect staff to the original correctly encoded facilities, then remove
-- the duplicate facilities created by the damaged seed input.
CREATE TEMP TABLE bad_branches AS
SELECT bad.branch_id AS bad_id, good.branch_id AS good_id
FROM branches bad JOIN branches good ON good.phone=bad.phone
WHERE bad.name LIKE '%?%' AND good.name NOT LIKE '%?%'
  AND bad.phone IN ('02253000001','02430000002','02363000003');

CREATE TEMP TABLE bad_departments AS
SELECT b.department_id AS bad_id, g.department_id AS good_id
FROM bad_branches m
JOIN LATERAL (SELECT department_id,row_number() OVER (ORDER BY department_id) AS pos
              FROM departments WHERE branch_id=m.bad_id) b ON true
JOIN LATERAL (SELECT department_id,row_number() OVER (ORDER BY department_id) AS pos
              FROM departments WHERE branch_id=m.good_id) g ON g.pos=b.pos;

CREATE TEMP TABLE bad_rooms AS
SELECT b.room_id AS bad_id, g.room_id AS good_id
FROM bad_departments m
JOIN LATERAL (SELECT room_id,row_number() OVER (ORDER BY room_id) AS pos
              FROM rooms WHERE department_id=m.bad_id) b ON true
JOIN LATERAL (SELECT room_id,row_number() OVER (ORDER BY room_id) AS pos
              FROM rooms WHERE department_id=m.good_id) g ON g.pos=b.pos;

UPDATE staffs s SET branch_id=gb.good_id, department_id=gd.good_id, room_id=gr.good_id
FROM bad_branches gb, bad_departments gd, bad_rooms gr
WHERE s.branch_id=gb.bad_id AND s.department_id=gd.bad_id AND s.room_id=gr.bad_id;

DELETE FROM rooms WHERE room_id IN (SELECT bad_id FROM bad_rooms);
DELETE FROM departments WHERE department_id IN (SELECT bad_id FROM bad_departments);
DELETE FROM branches WHERE branch_id IN (SELECT bad_id FROM bad_branches);

COMMIT;
"""

if len(sys.argv) != 2:
    raise SystemExit("Usage: repair_010_encoding.py OUTPUT.sql")
Path(sys.argv[1]).write_text(sql, encoding="utf-8")
