-- Jalankan SEKALI untuk database lama.
USE kalender_kita;

ALTER TABLE activities
  ADD COLUMN completed TINYINT(1) NOT NULL DEFAULT 0 AFTER milestone;