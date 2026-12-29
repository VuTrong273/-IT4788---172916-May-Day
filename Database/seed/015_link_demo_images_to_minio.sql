-- Run after uploading the two labeled demo JPEGs to a unique MinIO key for
-- each seed 010 medical record. See Database/seed/README.md.
BEGIN;

UPDATE media_attachments AS image
SET file_path = 'images/demo-seed-010/' || image.medical_record_id || '/' || image.file_path,
    file_url = '',
    file_size = CASE image.file_path
      WHEN 'lesion-arm.jpg' THEN 22617
      WHEN 'lesion-abdomen.jpg' THEN 22895
    END
WHERE image.file_path IN ('lesion-arm.jpg', 'lesion-abdomen.jpg')
  AND EXISTS (
    SELECT 1 FROM medical_records record
    JOIN users patient ON patient.user_id = record.patient_id
    WHERE record.medical_record_id = image.medical_record_id
      AND patient.phone BETWEEN '0920000001' AND '0920000100'
  );

COMMIT;
