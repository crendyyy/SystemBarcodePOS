-- =====================================================================
-- MiniMart POS - DATA CONTOH (opsional, hanya untuk mencoba aplikasi)
-- ---------------------------------------------------------------------
-- Jalankan SETELAH schema.sql. JANGAN dipakai untuk toko sungguhan.
--
-- Akun demo (semua password: demo1234)
--   Pemilik : andi
--   Kasir   : siti.kasir, doni.kasir
--   Kasir nonaktif: maya.kasir
--
-- Tanggal kedaluwarsa & transaksi dibuat relatif terhadap hari ini,
-- jadi notifikasi dan grafik 7 hari langsung terisi.
-- =====================================================================

SET NAMES utf8mb4;
SET @pwd = '$2y$10$2Yo8b6.kUOyHlQ6qqRfO9uZKmhsRAa7aSqaDcx8COALTKmg1mOSWW';

-- Toko & pengguna ------------------------------------------------------
INSERT INTO stores (name, address, city, phone, tagline, expiry_warning_days)
VALUES ('MiniMart Sejahtera', 'Jl. Merdeka No. 12, Kel. Sukajadi', 'Batam', '0778-123456', 'Mudah, dekat, lengkap', 30);
SET @store = LAST_INSERT_ID();

INSERT INTO users (store_id, role, full_name, username, email, phone, password_hash, email_verified_at)
VALUES (@store, 'owner', 'Andi Rahman', 'andi', 'andi@contoh.com', '081234567890', @pwd, NOW());
SET @owner = LAST_INSERT_ID();

INSERT INTO users (store_id, role, full_name, username, phone, password_hash)
VALUES (@store, 'kasir', 'Siti Rahma', 'siti.kasir', '081211112222', @pwd);
SET @siti = LAST_INSERT_ID();

INSERT INTO users (store_id, role, full_name, username, phone, password_hash)
VALUES (@store, 'kasir', 'Doni Saputra', 'doni.kasir', '081233334444', @pwd);
SET @doni = LAST_INSERT_ID();

INSERT INTO users (store_id, role, full_name, username, phone, password_hash, is_active)
VALUES (@store, 'kasir', 'Maya Anjani', 'maya.kasir', '081255556666', @pwd, 0);

-- Kategori -------------------------------------------------------------
INSERT INTO categories (store_id, name) VALUES (@store, 'Makanan');         SET @c_makanan = LAST_INSERT_ID();
INSERT INTO categories (store_id, name) VALUES (@store, 'Minuman');         SET @c_minuman = LAST_INSERT_ID();
INSERT INTO categories (store_id, name) VALUES (@store, 'Snack');           SET @c_snack = LAST_INSERT_ID();
INSERT INTO categories (store_id, name) VALUES (@store, 'Kebutuhan Rumah'); SET @c_rumah = LAST_INSERT_ID();
INSERT INTO categories (store_id, name) VALUES (@store, 'Lainnya');

-- Barang (stok = stok SAAT INI, sesudah transaksi contoh di bawah) ----
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_minuman, '899100210001', 'Susu UHT 1L',            18500, 15000,  3,  5, CURDATE() + INTERVAL 45 DAY);  SET @p1 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_makanan, '899100240005', 'Roti Tawar Kupas',       16000, 12500, 12,  5, CURDATE() + INTERVAL 2 DAY);   SET @p2 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_minuman, '899100270019', 'Kopi Bubuk 200g',        22500, 18000, 24,  5, CURDATE() + INTERVAL 300 DAY); SET @p3 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_makanan, '899100260011', 'Mi Instan Goreng',        3500,  2800, 36, 10, CURDATE() + INTERVAL 200 DAY); SET @p4 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_minuman, '899100220023', 'Air Mineral 600ml',       4000,  2500, 48, 12, CURDATE() + INTERVAL 365 DAY); SET @p5 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_minuman, '899100230017', 'Teh Botol 450ml',         6000,  4500, 20,  6, CURDATE() + INTERVAL 120 DAY); SET @p6 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_snack,   '899100250031', 'Biskuit Cokelat 130g',    9500,  7000, 15,  5, CURDATE() + INTERVAL 90 DAY);  SET @p7 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_snack,   '899100280049', 'Keripik Kentang 68g',    11000,  8500,  0,  5, CURDATE() + INTERVAL 150 DAY);
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_rumah,   '899100290057', 'Sabun Mandi 85g',         4500,  3200, 30,  6, NULL);                         SET @p9 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_rumah,   '899100300063', 'Pasta Gigi 190g',        13500, 10500, 18,  5, NULL);                         SET @p10 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_rumah,   '899100310071', 'Deterjen Bubuk 800g',    24000, 19500, 10,  4, NULL);                         SET @p11 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_makanan, '899100320089', 'Minyak Goreng 2L',       38000, 33000,  8,  4, CURDATE() + INTERVAL 240 DAY); SET @p12 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_makanan, '899100330095', 'Gula Pasir 1kg',         17500, 15000, 14,  5, CURDATE() + INTERVAL 365 DAY); SET @p13 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_makanan, '899100340101', 'Beras Premium 5kg',      75000, 68000,  6,  3, CURDATE() + INTERVAL 180 DAY); SET @p14 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_minuman, '899100350118', 'Yogurt Stroberi 200ml',   8500,  6500,  7,  4, CURDATE() - INTERVAL 3 DAY);   SET @p15 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_snack,   '899100360124', 'Cokelat Batang 50g',      7500,  5500, 25,  6, CURDATE() + INTERVAL 60 DAY);  SET @p16 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_rumah,   '899100370130', 'Tisu Wajah 250 Lembar',  14000, 11000, 12,  4, NULL);                         SET @p17 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_makanan, '899100380146', 'Kecap Manis 520ml',      21000, 17500,  9,  3, CURDATE() + INTERVAL 200 DAY); SET @p18 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_minuman, '899100390152', 'Susu Kental Manis 370g', 12000,  9500,  4,  5, CURDATE() + INTERVAL 20 DAY);  SET @p19 = LAST_INSERT_ID();
INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date) VALUES
(@store, @c_snack,   '899100400169', 'Permen Mint 20g',         5000,  3500, 40, 10, CURDATE() + INTERVAL 400 DAY); SET @p20 = LAST_INSERT_ID();

-- Stok awal (10 hari lalu). Barang yang ikut terjual memakai stok awal
-- = stok sekarang + jumlah terjual, supaya riwayatnya konsisten.
SET @t_awal = TIMESTAMP(CURDATE() - INTERVAL 10 DAY, '08:00:00');
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, note, created_at) VALUES
(@store, @p1,  @owner, 'awal',  3,  3, 'Stok awal', @t_awal),
(@store, @p2,  @owner, 'awal',  2,  2, 'Stok awal', @t_awal),
(@store, @p3,  @owner, 'awal', 26, 26, 'Stok awal', @t_awal),
(@store, @p4,  @owner, 'awal', 46, 46, 'Stok awal', @t_awal),
(@store, @p5,  @owner, 'awal', 59, 59, 'Stok awal', @t_awal),
(@store, @p6,  @owner, 'awal', 23, 23, 'Stok awal', @t_awal),
(@store, @p7,  @owner, 'awal', 18, 18, 'Stok awal', @t_awal),
(@store, @p9,  @owner, 'awal', 30, 30, 'Stok awal', @t_awal),
(@store, @p10, @owner, 'awal', 18, 18, 'Stok awal', @t_awal),
(@store, @p11, @owner, 'awal', 10, 10, 'Stok awal', @t_awal),
(@store, @p12, @owner, 'awal',  8,  8, 'Stok awal', @t_awal),
(@store, @p13, @owner, 'awal', 14, 14, 'Stok awal', @t_awal),
(@store, @p14, @owner, 'awal',  6,  6, 'Stok awal', @t_awal),
(@store, @p15, @owner, 'awal',  7,  7, 'Stok awal', @t_awal),
(@store, @p16, @owner, 'awal', 27, 27, 'Stok awal', @t_awal),
(@store, @p17, @owner, 'awal', 12, 12, 'Stok awal', @t_awal),
(@store, @p18, @owner, 'awal',  9,  9, 'Stok awal', @t_awal),
(@store, @p19, @owner, 'awal',  4,  4, 'Stok awal', @t_awal),
(@store, @p20, @owner, 'awal', 45, 45, 'Stok awal', @t_awal);

-- Barang masuk kemarin: Roti Tawar +10
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, expiry_date, supplier, created_at)
VALUES (@store, @p2, @siti, 'masuk', 10, 12, CURDATE() + INTERVAL 2 DAY, 'PT Roti Nusantara', TIMESTAMP(CURDATE() - INTERVAL 1 DAY, '07:30:00'));

-- Transaksi contoh 7 hari terakhir -------------------------------------
-- S1: 6 hari lalu - Mi x3, Air x2
SET @t = TIMESTAMP(CURDATE() - INTERVAL 6 DAY, '09:15:00');
INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount, created_at)
VALUES (@store, @siti, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), 5, 18500, 'tunai', 20000, 1500, @t);
SET @s = LAST_INSERT_ID();
INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal) VALUES
(@s, @p4, '899100260011', 'Mi Instan Goreng', 3500, 3, 10500),
(@s, @p5, '899100220023', 'Air Mineral 600ml', 4000, 2, 8000);
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note, created_at) VALUES
(@store, @p4, @siti, 'penjualan', -3, 43, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t),
(@store, @p5, @siti, 'penjualan', -2, 57, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t);

-- S2: 5 hari lalu - Teh x2, Biskuit x1
SET @t = TIMESTAMP(CURDATE() - INTERVAL 5 DAY, '10:20:00');
INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount, created_at)
VALUES (@store, @doni, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), 3, 21500, 'tunai', 50000, 28500, @t);
SET @s = LAST_INSERT_ID();
INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal) VALUES
(@s, @p6, '899100230017', 'Teh Botol 450ml', 6000, 2, 12000),
(@s, @p7, '899100250031', 'Biskuit Cokelat 130g', 9500, 1, 9500);
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note, created_at) VALUES
(@store, @p6, @doni, 'penjualan', -2, 21, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t),
(@store, @p7, @doni, 'penjualan', -1, 17, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t);

-- S3: 5 hari lalu - Air x4 (QRIS)
SET @t = TIMESTAMP(CURDATE() - INTERVAL 5 DAY, '16:05:00');
INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount, created_at)
VALUES (@store, @siti, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-002'), 4, 16000, 'qris', 16000, 0, @t);
SET @s = LAST_INSERT_ID();
INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal) VALUES
(@s, @p5, '899100220023', 'Air Mineral 600ml', 4000, 4, 16000);
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note, created_at) VALUES
(@store, @p5, @siti, 'penjualan', -4, 53, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-002'), @t);

-- S4: 4 hari lalu - Kopi x1, Permen x2
SET @t = TIMESTAMP(CURDATE() - INTERVAL 4 DAY, '11:40:00');
INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount, created_at)
VALUES (@store, @doni, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), 3, 32500, 'tunai', 50000, 17500, @t);
SET @s = LAST_INSERT_ID();
INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal) VALUES
(@s, @p3,  '899100270019', 'Kopi Bubuk 200g', 22500, 1, 22500),
(@s, @p20, '899100400169', 'Permen Mint 20g', 5000, 2, 10000);
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note, created_at) VALUES
(@store, @p3,  @doni, 'penjualan', -1, 25, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t),
(@store, @p20, @doni, 'penjualan', -2, 43, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t);

-- S5: 3 hari lalu - Mi x5, Cokelat x2
SET @t = TIMESTAMP(CURDATE() - INTERVAL 3 DAY, '08:30:00');
INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount, created_at)
VALUES (@store, @siti, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), 7, 32500, 'tunai', 35000, 2500, @t);
SET @s = LAST_INSERT_ID();
INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal) VALUES
(@s, @p4,  '899100260011', 'Mi Instan Goreng', 3500, 5, 17500),
(@s, @p16, '899100360124', 'Cokelat Batang 50g', 7500, 2, 15000);
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note, created_at) VALUES
(@store, @p4,  @siti, 'penjualan', -5, 38, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t),
(@store, @p16, @siti, 'penjualan', -2, 25, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t);

-- S6: 2 hari lalu - Air x3, Teh x1, Biskuit x2 (transfer)
SET @t = TIMESTAMP(CURDATE() - INTERVAL 2 DAY, '13:10:00');
INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount, created_at)
VALUES (@store, @owner, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), 6, 37000, 'transfer', 37000, 0, @t);
SET @s = LAST_INSERT_ID();
INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal) VALUES
(@s, @p5, '899100220023', 'Air Mineral 600ml', 4000, 3, 12000),
(@s, @p6, '899100230017', 'Teh Botol 450ml', 6000, 1, 6000),
(@s, @p7, '899100250031', 'Biskuit Cokelat 130g', 9500, 2, 19000);
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note, created_at) VALUES
(@store, @p5, @owner, 'penjualan', -3, 50, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t),
(@store, @p6, @owner, 'penjualan', -1, 20, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t),
(@store, @p7, @owner, 'penjualan', -2, 15, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t);

-- S7: kemarin - Permen x3, Mi x2
SET @t = TIMESTAMP(CURDATE() - INTERVAL 1 DAY, '19:45:00');
INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount, created_at)
VALUES (@store, @siti, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), 5, 22000, 'tunai', 22000, 0, @t);
SET @s = LAST_INSERT_ID();
INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal) VALUES
(@s, @p20, '899100400169', 'Permen Mint 20g', 5000, 3, 15000),
(@s, @p4,  '899100260011', 'Mi Instan Goreng', 3500, 2, 7000);
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note, created_at) VALUES
(@store, @p20, @siti, 'penjualan', -3, 40, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t),
(@store, @p4,  @siti, 'penjualan', -2, 36, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t);

-- S8: hari ini - Kopi x1, Air x2
SET @t = TIMESTAMP(CURDATE(), '00:05:00');
INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount, created_at)
VALUES (@store, @doni, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), 3, 30500, 'tunai', 50000, 19500, @t);
SET @s = LAST_INSERT_ID();
INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal) VALUES
(@s, @p3, '899100270019', 'Kopi Bubuk 200g', 22500, 1, 22500),
(@s, @p5, '899100220023', 'Air Mineral 600ml', 4000, 2, 8000);
INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note, created_at) VALUES
(@store, @p3, @doni, 'penjualan', -1, 24, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t),
(@store, @p5, @doni, 'penjualan', -2, 48, @s, CONCAT('TRX-', DATE_FORMAT(@t, '%y%m%d'), '-001'), @t);
