<?php

const PRODUCT_IMAGE_DIR = __DIR__ . '/../uploads/products';
const PRODUCT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const PRODUCT_IMAGE_TYPES = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'];

const PRODUCT_SELECT = 'SELECT p.id, p.category_id, c.name AS category_name, p.code, p.name, p.price, p.cost_price,
                               p.stock, p.min_stock, p.expiry_date, p.image, p.created_at, p.updated_at
                          FROM products p
                          LEFT JOIN categories c ON c.id = p.category_id';

/** Tambahkan status stok & kedaluwarsa yang dihitung dari data barang. */
function present_product(array $p, int $warnDays): array
{
    $p['stock_status'] = $p['stock'] <= 0 ? 'habis' : ($p['stock'] <= $p['min_stock'] ? 'menipis' : 'tersedia');
    $p['expiry_status'] = null;
    $p['days_to_expiry'] = null;
    if ($p['expiry_date']) {
        $today = new DateTime('today');
        $expiry = new DateTime($p['expiry_date']);
        $days = (int) $today->diff($expiry)->format('%r%a');
        $p['days_to_expiry'] = $days;
        $p['expiry_status'] = $days < 0 ? 'kedaluwarsa' : ($days <= $warnDays ? 'hampir' : 'aman');
    }
    return $p;
}

function store_warn_days(int $storeId): int
{
    return (int) db_value('SELECT expiry_warning_days FROM stores WHERE id = ?', [$storeId]);
}

function find_product(int $id, int $storeId, bool $forUpdate = false): array
{
    $product = db_one(
        'SELECT * FROM products WHERE id = ? AND store_id = ? AND is_active = 1' . ($forUpdate ? ' FOR UPDATE' : ''),
        [$id, $storeId]
    );
    if (!$product) {
        throw new HttpError(404, 'Barang tidak ditemukan.');
    }
    return $product;
}

function products_list(): array
{
    $user = auth_user();
    $storeId = (int) $user['store_id'];
    $warnDays = store_warn_days($storeId);

    $where = ['p.store_id = ?', 'p.is_active = 1'];
    $params = [$storeId];

    $q = query('q');
    if ($q !== null && $q !== '') {
        $where[] = '(p.name LIKE ? OR p.code LIKE ?)';
        $like = '%' . addcslashes($q, '%_\\') . '%';
        array_push($params, $like, $like);
    }
    $categoryId = query_int('category_id', 0, 0, PHP_INT_MAX);
    if ($categoryId) {
        $where[] = 'p.category_id = ?';
        $params[] = $categoryId;
    }
    switch (query('filter')) {
        case 'menipis':
            $where[] = 'p.stock <= p.min_stock';
            break;
        case 'habis':
            $where[] = 'p.stock <= 0';
            break;
        case 'hampir':
            $where[] = 'p.expiry_date BETWEEN CURDATE() AND CURDATE() + INTERVAL ? DAY';
            $params[] = $warnDays;
            break;
        case 'kedaluwarsa':
            $where[] = 'p.expiry_date < CURDATE()';
            break;
    }

    $whereSql = implode(' AND ', $where);
    $total = (int) db_value("SELECT COUNT(*) FROM products p WHERE $whereSql", $params);

    $limit = query_int('limit', 30, 1, 100);
    $page = query_int('page', 1, 1, 100000);
    $offset = ($page - 1) * $limit;
    $order = in_array(query('filter'), ['hampir', 'kedaluwarsa'], true) ? 'p.expiry_date, p.name' : 'p.name';
    $rows = db_all(PRODUCT_SELECT . " WHERE $whereSql ORDER BY $order LIMIT $limit OFFSET $offset", $params);

    return [
        'items' => array_map(fn ($p) => present_product($p, $warnDays), $rows),
        'total' => $total,
        'page'  => $page,
        'limit' => $limit,
    ];
}

/**
 * Variasi kode yang dianggap barang sama, urut dari yang paling persis:
 * kode asli, UPC-A <-> EAN-13 (awalan 0), dan tanpa digit cek terakhir
 * (barang yang kodenya dulu diketik manual tanpa digit cek).
 */
function barcode_candidates(string $code): array
{
    $list = [$code];
    if (ctype_digit($code)) {
        $len = strlen($code);
        if ($len === 12) {
            $list[] = '0' . $code;
        }
        if ($len === 13 && $code[0] === '0') {
            $list[] = substr($code, 1);
        }
        if ($len === 13 || $len === 8) {
            $list[] = substr($code, 0, -1);
        }
    }
    return array_values(array_unique($list));
}

/** Cari barang berdasarkan kode/barcode (untuk scan). */
function products_lookup(): array
{
    $user = auth_user();
    $code = query('code');
    if (!$code) {
        throw new HttpError(422, 'Kode barang wajib diisi.');
    }
    $candidates = barcode_candidates($code);
    $in = db_placeholders(count($candidates));
    $row = db_one(
        PRODUCT_SELECT . " WHERE p.store_id = ? AND p.is_active = 1 AND p.code IN ($in)
                           ORDER BY FIELD(p.code, $in) LIMIT 1",
        array_merge([$user['store_id']], $candidates, $candidates)
    );
    if (!$row) {
        throw new HttpError(404, "Barang dengan kode $code tidak ditemukan.");
    }
    return present_product($row, store_warn_days((int) $user['store_id']));
}

/**
 * Saran nama untuk Tambah Barang dari katalog barcode bersama (product_catalog),
 * plus barang toko ini yang sudah memakai kode tersebut (agar tidak dobel).
 */
function catalog_lookup(): array
{
    $user = require_owner();
    $code = trim((string) query('code'));
    if ($code === '') {
        throw new HttpError(422, 'Kode barang wajib diisi.');
    }
    $candidates = barcode_candidates($code);
    $in = db_placeholders(count($candidates));

    $existing = db_one(
        "SELECT id, name, code FROM products WHERE store_id = ? AND is_active = 1 AND code IN ($in)
          ORDER BY FIELD(code, $in) LIMIT 1",
        array_merge([$user['store_id']], $candidates, $candidates)
    );
    // Katalog hanya berisi kode dengan digit cek valid: varian "tanpa digit cek" justru
    // bisa cocok ke barcode 12 digit barang lain, jadi tidak dipakai di sini.
    $catalogCodes = array_values(array_diff($candidates, [substr($code, 0, -1)]));
    $inCatalog = db_placeholders(count($catalogCodes));
    try {
        $name = db_value(
            "SELECT name FROM product_catalog WHERE barcode IN ($inCatalog) ORDER BY FIELD(barcode, $inCatalog) LIMIT 1",
            array_merge($catalogCodes, $catalogCodes)
        );
    } catch (PDOException) {
        $name = null; // katalog_produk.sql belum dijalankan: lanjut tanpa katalog.
    }
    return ['code' => $code, 'name' => $name ?: null, 'existing' => $existing ?: null];
}

function products_show(int $id): array
{
    $user = auth_user();
    $storeId = (int) $user['store_id'];
    $row = db_one(PRODUCT_SELECT . ' WHERE p.id = ? AND p.store_id = ? AND p.is_active = 1', [$id, $storeId]);
    if (!$row) {
        throw new HttpError(404, 'Barang tidak ditemukan.');
    }
    $product = present_product($row, store_warn_days($storeId));
    $product['movements'] = db_all(
        'SELECT m.id, m.type, m.qty, m.stock_after, m.expiry_date, m.supplier, m.note, m.sale_id, m.created_at,
                u.full_name AS user_name
           FROM stock_movements m
           JOIN users u ON u.id = m.user_id
          WHERE m.product_id = ?
          ORDER BY m.created_at DESC, m.id DESC
          LIMIT 10',
        [$id]
    );
    return $product;
}

function validate_product(int $storeId, int $exceptId = 0, bool $isCreate = true): array
{
    $v = new Validator(input());
    $data = [
        'code'        => $v->str('code', 'Kode barang', 50),
        'name'        => $v->str('name', 'Nama barang', 150, true, 2),
        'category_id' => $v->int('category_id', 'Kategori', 1, null, false),
        'price'       => $v->int('price', 'Harga jual', 1, 1000000000),
        'cost_price'  => $v->int('cost_price', 'Harga beli', 0, 1000000000, false),
        'min_stock'   => $v->int('min_stock', 'Batas minimum', 1, 1000000),
        'expiry_date' => $v->date('expiry_date', 'Tanggal kedaluwarsa'),
    ];
    if ($isCreate) {
        $data['stock'] = $v->int('stock', 'Stok awal', 0, 1000000) ?? 0;
    }
    if ($data['code'] && !preg_match('/^[A-Za-z0-9\-_.]+$/', $data['code'])) {
        $v->error('code', 'Kode barang hanya boleh huruf, angka, dan tanda - _ .');
    }
    if ($data['code'] && !isset($v->errors['code'])
        && db_value('SELECT COUNT(*) FROM products WHERE store_id = ? AND code = ? AND is_active = 1 AND id <> ?', [$storeId, $data['code'], $exceptId])) {
        $v->error('code', 'Kode barang sudah dipakai barang lain.');
    }
    if ($data['category_id'] && !db_value('SELECT COUNT(*) FROM categories WHERE id = ? AND store_id = ?', [$data['category_id'], $storeId])) {
        $v->error('category_id', 'Kategori tidak valid.');
    }
    $v->check();
    return $data;
}

function products_create(): array
{
    $user = require_owner();
    $storeId = (int) $user['store_id'];
    $data = validate_product($storeId);

    $id = db_transaction(function () use ($data, $storeId, $user) {
        $id = db_insert(
            'INSERT INTO products (store_id, category_id, code, name, price, cost_price, stock, min_stock, expiry_date)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$storeId, $data['category_id'], $data['code'], $data['name'], $data['price'], $data['cost_price'],
             $data['stock'], $data['min_stock'], $data['expiry_date']]
        );
        if ($data['stock'] > 0) {
            db_run(
                "INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, expiry_date, note)
                 VALUES (?, ?, ?, 'awal', ?, ?, ?, 'Stok awal')",
                [$storeId, $id, $user['id'], $data['stock'], $data['stock'], $data['expiry_date']]
            );
        }
        return $id;
    });
    return products_show($id);
}

function products_update(int $id): array
{
    $user = require_owner();
    $storeId = (int) $user['store_id'];
    find_product($id, $storeId);
    // Stok tidak diubah di sini: gunakan Barang Masuk atau Penyesuaian Stok.
    $data = validate_product($storeId, $id, false);
    db_run(
        'UPDATE products SET category_id = ?, code = ?, name = ?, price = ?, cost_price = ?, min_stock = ?, expiry_date = ?
          WHERE id = ?',
        [$data['category_id'], $data['code'], $data['name'], $data['price'], $data['cost_price'],
         $data['min_stock'], $data['expiry_date'], $id]
    );
    return products_show($id);
}

function products_delete(int $id): array
{
    $user = require_owner();
    find_product($id, (int) $user['store_id']);
    // Soft delete supaya struk & riwayat stok lama tetap bisa dibaca.
    db_run('UPDATE products SET is_active = 0 WHERE id = ?', [$id]);
    return ['ok' => true];
}

/** Penyesuaian stok (stock opname), misal barang rusak/hilang. */
function products_adjust(int $id): array
{
    $user = require_owner();
    $storeId = (int) $user['store_id'];
    $v = new Validator(input());
    $newStock = $v->int('stock', 'Stok sebenarnya', 0, 1000000);
    $note = $v->str('note', 'Alasan penyesuaian', 255, true, 3);
    $v->check();

    db_transaction(function () use ($id, $storeId, $user, $newStock, $note) {
        $product = find_product($id, $storeId, true);
        $diff = $newStock - (int) $product['stock'];
        if ($diff === 0) {
            throw new HttpError(422, 'Stok tidak berubah.', ['stock' => 'Stok sama dengan stok saat ini.']);
        }
        db_run('UPDATE products SET stock = ? WHERE id = ?', [$newStock, $id]);
        db_run(
            "INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, note)
             VALUES (?, ?, ?, 'penyesuaian', ?, ?, ?)",
            [$storeId, $id, $user['id'], $diff, $newStock, $note]
        );
    });
    return products_show($id);
}

/**
 * Unggah/ganti foto barang (multipart, field "image").
 * Foto sudah diperkecil di browser, jadi server cukup memeriksa & menyimpannya (tanpa GD).
 */
function products_image_upload(int $id): array
{
    $user = require_owner();
    $product = find_product($id, (int) $user['store_id']);

    $file = $_FILES['image'] ?? null;
    $error = is_array($file) ? $file['error'] : UPLOAD_ERR_NO_FILE;
    if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE
        || ($error === UPLOAD_ERR_OK && $file['size'] > PRODUCT_IMAGE_MAX_BYTES)) {
        throw new HttpError(422, 'Ukuran foto maksimal 2 MB.', ['image' => 'Ukuran foto maksimal 2 MB.']);
    }
    if ($error !== UPLOAD_ERR_OK) {
        throw new HttpError(422, 'Foto gagal diunggah.', ['image' => 'Pilih foto barang.']);
    }
    $info = @getimagesize($file['tmp_name']);
    $ext = $info ? (PRODUCT_IMAGE_TYPES[$info[2]] ?? null) : null;
    if (!$ext) {
        throw new HttpError(422, 'Foto harus berformat JPG, PNG, atau WebP.', ['image' => 'Format foto tidak didukung.']);
    }

    if (!is_dir(PRODUCT_IMAGE_DIR)) {
        @mkdir(PRODUCT_IMAGE_DIR, 0755, true);
    }
    // Nama acak: tidak bisa ditebak & cache browser otomatis berganti saat foto diganti.
    $name = sprintf('%d-%d-%s.%s', $user['store_id'], $id, bin2hex(random_bytes(6)), $ext);
    if (!@move_uploaded_file($file['tmp_name'], PRODUCT_IMAGE_DIR . '/' . $name)) {
        throw new HttpError(500, 'Foto gagal disimpan. Pastikan folder api/uploads/products ada dan bisa ditulisi.');
    }
    db_run('UPDATE products SET image = ? WHERE id = ?', [$name, $id]);
    remove_product_image($product['image']);
    return products_show($id);
}

function products_image_delete(int $id): array
{
    $user = require_owner();
    $product = find_product($id, (int) $user['store_id']);
    db_run('UPDATE products SET image = NULL WHERE id = ?', [$id]);
    remove_product_image($product['image']);
    return products_show($id);
}

function remove_product_image(?string $name): void
{
    if ($name && preg_match('/^[\w-]+\.(jpg|png|webp)$/', $name)) {
        @unlink(PRODUCT_IMAGE_DIR . '/' . $name);
    }
}
