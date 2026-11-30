<?php

const PAYMENT_METHODS = ['tunai', 'qris', 'transfer'];

function sales_create(): array
{
    $user = auth_user();
    $storeId = (int) $user['store_id'];
    $data = input();
    $v = new Validator($data);
    $method = $v->in('payment_method', 'Metode pembayaran', PAYMENT_METHODS, 'tunai');
    $paid = $v->int('paid_amount', 'Uang diterima', 0, 2000000000, $method === 'tunai');

    // Gabungkan baris dengan barang yang sama.
    $qtyById = [];
    foreach (is_array($data['items'] ?? null) ? $data['items'] : [] as $item) {
        $productId = filter_var($item['product_id'] ?? null, FILTER_VALIDATE_INT);
        $qty = filter_var($item['qty'] ?? null, FILTER_VALIDATE_INT);
        if (!$productId || !$qty || $qty < 1 || $qty > 100000) {
            $v->error('items', 'Data keranjang tidak valid.');
            break;
        }
        $qtyById[$productId] = ($qtyById[$productId] ?? 0) + $qty;
    }
    if (!$qtyById) {
        $v->error('items', 'Keranjang masih kosong.');
    }
    if (count($qtyById) > 200) {
        $v->error('items', 'Maksimal 200 jenis barang per transaksi.');
    }
    $v->check();

    $saleId = db_transaction(function () use ($storeId, $user, $qtyById, $method, $paid) {
        // Kunci baris toko agar nomor transaksi tidak bentrok.
        db_one('SELECT id FROM stores WHERE id = ? FOR UPDATE', [$storeId]);

        $ids = array_keys($qtyById);
        $products = db_all(
            'SELECT id, code, name, price, stock FROM products
              WHERE store_id = ? AND is_active = 1 AND id IN (' . db_placeholders(count($ids)) . ')
              FOR UPDATE',
            array_merge([$storeId], $ids)
        );
        $byId = array_column($products, null, 'id');

        $errors = [];
        $total = 0;
        $totalItems = 0;
        foreach ($qtyById as $id => $qty) {
            $p = $byId[$id] ?? null;
            if (!$p) {
                $errors["item_$id"] = 'Ada barang di keranjang yang sudah dihapus. Muat ulang keranjang.';
                continue;
            }
            if ($p['stock'] < $qty) {
                $errors["item_$id"] = $p['stock'] > 0
                    ? "Stok {$p['name']} tinggal {$p['stock']}."
                    : "Stok {$p['name']} habis.";
            }
            $total += $p['price'] * $qty;
            $totalItems += $qty;
        }
        if ($errors) {
            throw new HttpError(409, reset($errors), $errors);
        }

        if ($method === 'tunai') {
            if ($paid < $total) {
                throw new HttpError(422, 'Uang diterima kurang dari total belanja.', ['paid_amount' => 'Uang diterima kurang dari total.']);
            }
        } else {
            $paid = $total;
        }

        $todayCount = (int) db_value('SELECT COUNT(*) FROM sales WHERE store_id = ? AND created_at >= CURDATE()', [$storeId]);
        $invoice = sprintf('TRX-%s-%03d', date('ymd'), $todayCount + 1);

        $saleId = db_insert(
            'INSERT INTO sales (store_id, user_id, invoice_no, total_items, total, payment_method, paid_amount, change_amount)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [$storeId, $user['id'], $invoice, $totalItems, $total, $method, $paid, $paid - $total]
        );
        foreach ($qtyById as $id => $qty) {
            $p = $byId[$id];
            $stockAfter = $p['stock'] - $qty;
            db_run(
                'INSERT INTO sale_items (sale_id, product_id, product_code, product_name, price, qty, subtotal)
                 VALUES (?, ?, ?, ?, ?, ?, ?)',
                [$saleId, $id, $p['code'], $p['name'], $p['price'], $qty, $p['price'] * $qty]
            );
            db_run('UPDATE products SET stock = ? WHERE id = ?', [$stockAfter, $id]);
            db_run(
                "INSERT INTO stock_movements (store_id, product_id, user_id, type, qty, stock_after, sale_id, note)
                 VALUES (?, ?, ?, 'penjualan', ?, ?, ?, ?)",
                [$storeId, $id, $user['id'], -$qty, $stockAfter, $saleId, $invoice]
            );
        }
        return $saleId;
    });

    return sales_show($saleId);
}

function sales_list(): array
{
    $user = auth_user();
    $date = valid_date(query('date')) ?? date('Y-m-d');
    $where = ['s.store_id = ?', 's.created_at >= ?', 's.created_at < ?'];
    $params = [(int) $user['store_id'], $date, next_day($date)];

    $q = query('q');
    if ($q) {
        $like = '%' . addcslashes($q, '%_\\') . '%';
        $where[] = '(s.invoice_no LIKE ? OR u.full_name LIKE ?
                     OR EXISTS (SELECT 1 FROM sale_items si WHERE si.sale_id = s.id AND si.product_name LIKE ?))';
        array_push($params, $like, $like, $like);
    }
    $whereSql = implode(' AND ', $where);

    $items = db_all(
        "SELECT s.id, s.invoice_no, s.total_items, s.total, s.payment_method, s.created_at, u.full_name AS cashier_name,
                (SELECT GROUP_CONCAT(si.product_name ORDER BY si.id SEPARATOR ', ')
                   FROM sale_items si WHERE si.sale_id = s.id) AS items_summary
           FROM sales s
           JOIN users u ON u.id = s.user_id
          WHERE $whereSql
          ORDER BY s.created_at DESC, s.id DESC
          LIMIT 300",
        $params
    );
    $summary = [
        'count' => count($items),
        'total' => array_sum(array_column($items, 'total')),
    ];
    return ['date' => $date, 'items' => $items, 'summary' => $summary];
}

function sales_show(int $id): array
{
    $user = auth_user();
    $sale = db_one(
        'SELECT s.*, u.full_name AS cashier_name
           FROM sales s
           JOIN users u ON u.id = s.user_id
          WHERE s.id = ? AND s.store_id = ?',
        [$id, $user['store_id']]
    );
    if (!$sale) {
        throw new HttpError(404, 'Transaksi tidak ditemukan.');
    }
    $sale['items'] = db_all(
        'SELECT id, product_id, product_code, product_name, price, qty, subtotal FROM sale_items WHERE sale_id = ? ORDER BY id',
        [$id]
    );
    $sale['store'] = public_store(load_store((int) $user['store_id']));
    return $sale;
}
