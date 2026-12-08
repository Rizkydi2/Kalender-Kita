-- Untuk database LAMA (dibuat dari versi sebelum fitur milestone).
-- Jalankan SEKALI saja. Database baru tidak perlu ini.
USE kalender_kita;

ALTER TABLE activities
  ADD COLUMN milestone TINYINT(1) NOT NULL DEFAULT 0 AFTER resource,
  DROP COLUMN priority;