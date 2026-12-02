-- Eseguire una sola volta sul D1 NOVA, dopo migration-v05.sql.
ALTER TABLE experiments ADD COLUMN leverage INTEGER NOT NULL DEFAULT 0 CHECK(leverage BETWEEN 0 AND 100);
