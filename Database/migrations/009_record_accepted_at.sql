-- When the doctor accepted the record. Patient changes after this moment are
-- announced to the doctor; earlier ones belong to the original intake.
-- Records that already exist take the migration time through the column default,
-- which (unlike UPDATE) does not fire trg_medical_records_updated_at.
ALTER TABLE medical_records ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE medical_records ALTER COLUMN accepted_at DROP DEFAULT;
