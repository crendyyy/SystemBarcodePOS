<?php

function stock_in_create(): array
{
    $user = auth_user();
    $storeId = (int) $user['store_id'];
    $v = new Validator(input());
    $productId = $v->int('product_id', 'Barang', 1);
    $qty = $v->int('qty', 'Jumlah barang', 1, 1000000);
    $expiry = $v->date('expiry_date', 'Tanggal kedaluwarsa');
    $supplier = $v->str('supplier', 'Supplier', 100, false);
    $note = $v->str('note', 'Catatan', 255, false);
    if ($expiry && $expiry < date('Y-m-d')) {
        $v->error('expiry_date', 'Tanggal kedaluwarsa sudah lewat.');
    }
    $v->check();

    db_transaction(function () use ($productId, $storeId, $user, $qty, $expiry, $supplier, $note) {
        $product = find_product($productId, $storeId, true);
        $oldStock = (int) $product['stock'];
        $newStock = $oldStock + $qty;

        // Simpan tanggal kedaluwarsa terdekat dari stok yang masih ada.
        $newExpiry = $product['expiry_date'];
        if ($expiry) {
            $newExpiry = ($oldStock <= 0 || !$product['expiry_date'] || $expiry < $product['expiry_date'])
                ? $expiry
                : $product['expiry_date'];
        }

        db_run('UPDATE products SET stock = ?, expiry_date = ? WHERE id = ?', [$newStock, $newExpiry, $productId]);
        db_run(
            "INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, expiry_date, supplier, note)
             VALUES (?, ?, ?, 'masuk', ?, ?, ?, ?, ?)",
            [$storeId, $productId, $user['id'], $qty, $newStock, $expiry, $supplier, $note]
        );
    });
    return products_show($productId);
}

/** Riwayat pergerakan stok (semua barang atau satu barang). */
function stock_movements_list(): array
{
    $user = auth_user();
    $where = ['m.store_id = ?'];
    $params = [(int) $user['store_id']];

    $productId = query_int('product_id', 0, 0, PHP_INT_MAX);
    if ($productId) {
        $where[] = 'm.product_id = ?';
        $params[] = $productId;
    }
    $date = valid_date(query('date'));
    if ($date) {
        $where[] = 'm.created_at >= ? AND m.created_at < ?';
        array_push($params, $date, next_day($date));
    }
    $direction = query('direction');
    if ($direction === 'masuk') {
        $where[] = 'm.qty > 0';
    } elseif ($direction === 'keluar') {
        $where[] = 'm.qty < 0';
    }
    $q = query('q');
    if ($q) {
        $where[] = '(p.name LIKE ? OR p.code LIKE ?)';
        $like = '%' . addcslashes($q, '%_\\') . '%';
        array_push($params, $like, $like);
    }

    $whereSql = implode(' AND ', $where);
    $limit = query_int('limit', 50, 1, 200);
    $page = query_int('page', 1, 1, 100000);
    $offset = ($page - 1) * $limit;

    $total = (int) db_value("SELECT COUNT(*) FROM stock_movements m JOIN products p ON p.id = m.product_id WHERE $whereSql", $params);
    $items = db_all(
        "SELECT m.id, m.product_id, p.name AS product_name, p.code AS product_code, m.type, m.qty, m.stock_after,
                m.expiry_date, m.supplier, m.note, m.sale_id, s.invoice_no, m.created_at, u.full_name AS user_name
           FROM stock_movements m
           JOIN products p ON p.id = m.product_id
           JOIN users u ON u.id = m.user_id
           LEFT JOIN sales s ON s.id = m.sale_id
          WHERE $whereSql
          ORDER BY m.created_at DESC, m.id DESC
          LIMIT $limit OFFSET $offset",
        $params
    );
    return ['items' => $items, 'total' => $total, 'page' => $page, 'limit' => $limit];
}
