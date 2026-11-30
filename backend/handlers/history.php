<?php

/** Penanda aktivitas per hari untuk kalender di halaman Riwayat. */
function history_days(): array
{
    $user = auth_user();
    $from = valid_date(query('from'));
    $to = valid_date(query('to'));
    if (!$from || !$to || $from > $to) {
        throw new HttpError(422, 'Rentang tanggal tidak valid.');
    }
    if ((strtotime($to) - strtotime($from)) / 86400 > 62) {
        throw new HttpError(422, 'Rentang tanggal maksimal 62 hari.');
    }
    $params = [(int) $user['store_id'], $from, next_day($to)];

    $days = [];
    $sales = db_all(
        'SELECT DATE(created_at) AS d, COUNT(*) AS n FROM sales
          WHERE store_id = ? AND created_at >= ? AND created_at < ? GROUP BY DATE(created_at)',
        $params
    );
    foreach ($sales as $row) {
        $days[$row['d']] = ['sales' => (int) $row['n'], 'stock' => 0];
    }
    $moves = db_all(
        "SELECT DATE(created_at) AS d, COUNT(*) AS n FROM stock_movements
          WHERE store_id = ? AND created_at >= ? AND created_at < ? AND type <> 'penjualan' GROUP BY DATE(created_at)",
        $params
    );
    foreach ($moves as $row) {
        $days[$row['d']] = ['sales' => $days[$row['d']]['sales'] ?? 0, 'stock' => (int) $row['n']];
    }
    return $days;
}
