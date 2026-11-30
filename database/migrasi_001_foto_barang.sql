-- Migrasi 001: foto barang.
-- Jalankan SEKALI pada database yang sudah berjalan (dibuat dari schema.sql versi lama).
-- Database baru yang dibuat dari schema.sql terbaru tidak perlu menjalankan file ini.
--
-- Kolom berisi nama file foto; filenya disimpan di folder api/uploads/products/ di hosting.

ALTER TABLE products ADD COLUMN image VARCHAR(100) NULL AFTER expiry_date;
