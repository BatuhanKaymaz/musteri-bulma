-- Migration kayit tablosu. Tekrar calistirmak guvenlidir.
-- Sema degisiklikleri migrations/ altindaki numarali dosyalardadir.
CREATE TABLE IF NOT EXISTS schema_migrations (
    version    text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
);
