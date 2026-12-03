-- =====================================================================
-- Fiveora POS - Skema Database (MySQL 5.7+ / MariaDB 10.3+)
-- ---------------------------------------------------------------------
-- Cara pakai:
--   1. Buat database lewat panel hosting (misal: if0_xxx_pos).
--   2. Buka phpMyAdmin, pilih database tersebut, lalu Import / jalankan
--      file ini. File ini sengaja TIDAK berisi CREATE DATABASE / USE
--      karena hosting gratisan biasanya memberi nama database sendiri.
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS sale_items;
DROP TABLE IF EXISTS sales;
DROP TABLE IF EXISTS stock_movements;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS email_otps;
DROP TABLE IF EXISTS auth_tokens;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS stores;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- Toko. Satu pemilik = satu toko; semua data lain terikat ke store_id.
-- ---------------------------------------------------------------------
CREATE TABLE stores (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name                 VARCHAR(100) NOT NULL,
  address              VARCHAR(255) NOT NULL,
  city                 VARCHAR(100) NOT NULL,
  phone                VARCHAR(20)  NULL,
  tagline              VARCHAR(100) NULL,
  -- Barang dianggap "hampir kedaluwarsa" jika sisa harinya <= nilai ini
  expiry_warning_days  SMALLINT UNSIGNED NOT NULL DEFAULT 30,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Pengguna: pemilik (owner) dan kasir.
-- email_verified_at diisi setelah kode OTP email diverifikasi.
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  store_id            INT UNSIGNED NOT NULL,
  role                ENUM('owner','kasir') NOT NULL,
  full_name           VARCHAR(100) NOT NULL,
  username            VARCHAR(50)  NOT NULL,
  email               VARCHAR(150) NULL,
  phone               VARCHAR(20)  NULL,
  password_hash       VARCHAR(255) NOT NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  email_verified_at   DATETIME NULL,
  failed_login_count  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until        DATETIME NULL,
  last_login_at       DATETIME NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_store (store_id, role),
  CONSTRAINT fk_users_store FOREIGN KEY (store_id) REFERENCES stores (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Token login. Yang disimpan hanya hash SHA-256, bukan token aslinya.
-- ---------------------------------------------------------------------
CREATE TABLE auth_tokens (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED NOT NULL,
  token_hash    CHAR(64) NOT NULL,
  expires_at    DATETIME NOT NULL,
  last_used_at  DATETIME NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_auth_tokens_hash (token_hash),
  KEY idx_auth_tokens_user (user_id),
  CONSTRAINT fk_auth_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Kode OTP email (verifikasi email). Yang disimpan hanya hash SHA-256.
-- ---------------------------------------------------------------------
CREATE TABLE email_otps (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED NOT NULL,
  purpose      VARCHAR(30)  NOT NULL,
  email        VARCHAR(150) NOT NULL,
  code_hash    CHAR(64)     NOT NULL,
  attempts     TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at   DATETIME NOT NULL,
  consumed_at  DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_email_otps_user (user_id, purpose, created_at),
  CONSTRAINT fk_email_otps_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Kategori barang per toko.
-- ---------------------------------------------------------------------
CREATE TABLE categories (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  store_id    INT UNSIGNED NOT NULL,
  name        VARCHAR(50) NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_store_name (store_id, name),
  CONSTRAINT fk_categories_store FOREIGN KEY (store_id) REFERENCES stores (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Barang. Dihapus secara "soft delete" (is_active = 0) supaya riwayat
-- transaksi dan stok lama tetap utuh.
-- ---------------------------------------------------------------------
CREATE TABLE products (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  store_id     INT UNSIGNED NOT NULL,
  category_id  INT UNSIGNED NULL,
  code         VARCHAR(50)  NOT NULL,
  name         VARCHAR(150) NOT NULL,
  price        INT UNSIGNED NOT NULL,
  cost_price   INT UNSIGNED NULL,
  stock        INT NOT NULL DEFAULT 0,
  min_stock    INT UNSIGNED NOT NULL DEFAULT 1,
  expiry_date  DATE NULL,
  image        VARCHAR(100) NULL,          -- nama file di api/uploads/products/
  is_active    TINYINT(1) NOT NULL DEFAULT 1,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_products_store_code (store_id, code),
  KEY idx_products_store_name (store_id, name),
  KEY idx_products_category (category_id),
  CONSTRAINT fk_products_store FOREIGN KEY (store_id) REFERENCES stores (id) ON DELETE CASCADE,
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Penjualan (header struk).
-- ---------------------------------------------------------------------
CREATE TABLE sales (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  store_id        INT UNSIGNED NOT NULL,
  user_id         INT UNSIGNED NOT NULL,
  invoice_no      VARCHAR(30) NOT NULL,
  total_items     INT UNSIGNED NOT NULL,
  total           INT UNSIGNED NOT NULL,
  payment_method  ENUM('tunai','qris','transfer') NOT NULL DEFAULT 'tunai',
  paid_amount     INT UNSIGNED NOT NULL,
  change_amount   INT UNSIGNED NOT NULL DEFAULT 0,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sales_invoice (store_id, invoice_no),
  KEY idx_sales_store_date (store_id, created_at),
  CONSTRAINT fk_sales_store FOREIGN KEY (store_id) REFERENCES stores (id) ON DELETE CASCADE,
  CONSTRAINT fk_sales_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Rincian barang per penjualan. Nama, kode & harga disalin saat
-- transaksi agar struk lama tidak berubah bila data barang diubah.
-- ---------------------------------------------------------------------
CREATE TABLE sale_items (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sale_id       INT UNSIGNED NOT NULL,
  product_id    INT UNSIGNED NOT NULL,
  product_code  VARCHAR(50)  NOT NULL,
  product_name  VARCHAR(150) NOT NULL,
  price         INT UNSIGNED NOT NULL,
  qty           INT UNSIGNED NOT NULL,
  subtotal      INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_sale_items_sale (sale_id),
  KEY idx_sale_items_product (product_id),
  CONSTRAINT fk_sale_items_sale FOREIGN KEY (sale_id) REFERENCES sales (id) ON DELETE CASCADE,
  CONSTRAINT fk_sale_items_product FOREIGN KEY (product_id) REFERENCES products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Pergerakan stok: stok awal, barang masuk, penjualan, penyesuaian.
-- qty bertanda: positif = masuk, negatif = keluar.
-- ---------------------------------------------------------------------
CREATE TABLE stock_movements (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  store_id     INT UNSIGNED NOT NULL,
  product_id   INT UNSIGNED NOT NULL,
  user_id      INT UNSIGNED NOT NULL,
  type         ENUM('awal','masuk','penjualan','penyesuaian') NOT NULL,
  qty          INT NOT NULL,
  stock_after  INT NOT NULL,
  expiry_date  DATE NULL,
  image        VARCHAR(100) NULL,          -- nama file di api/uploads/products/
  supplier     VARCHAR(100) NULL,
  note         VARCHAR(255) NULL,
  sale_id      INT UNSIGNED NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_movements_store_date (store_id, created_at),
  KEY idx_movements_product (product_id, created_at),
  KEY idx_movements_sale (sale_id),
  CONSTRAINT fk_movements_store FOREIGN KEY (store_id) REFERENCES stores (id) ON DELETE CASCADE,
  CONSTRAINT fk_movements_product FOREIGN KEY (product_id) REFERENCES products (id),
  CONSTRAINT fk_movements_user FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_movements_sale FOREIGN KEY (sale_id) REFERENCES sales (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Katalog nama barang per barcode, bersama untuk semua toko (data
-- referensi, bukan stok). Isinya dari katalog_produk.sql (opsional).
-- Sengaja tidak di-DROP di atas agar isi katalog tidak hilang saat
-- skema dijalankan ulang.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_catalog (
  barcode  VARCHAR(14)  NOT NULL,
  name     VARCHAR(150) NOT NULL,
  PRIMARY KEY (barcode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
