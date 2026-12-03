-- Migrasi 002: kode OTP verifikasi email.
-- Jalankan sekali pada database yang sudah berjalan (phpMyAdmin → tab SQL).
-- Database baru cukup memakai schema.sql terbaru.

CREATE TABLE IF NOT EXISTS email_otps (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED NOT NULL,
  purpose      VARCHAR(30)  NOT NULL,          -- 'verifikasi_email'
  email        VARCHAR(150) NOT NULL,          -- alamat tujuan saat kode dibuat
  code_hash    CHAR(64)     NOT NULL,          -- SHA-256 dari kode, bukan kode aslinya
  attempts     TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at   DATETIME NOT NULL,
  consumed_at  DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_email_otps_user (user_id, purpose, created_at),
  CONSTRAINT fk_email_otps_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
