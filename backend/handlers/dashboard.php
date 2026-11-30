<?php

function dashboard_show(): array
{
    $user = auth_user();
    $storeId = (int) $user['store_id'];
    $warnDays = store_warn_days($storeId);

    $counts = db_one(
        'SELECT COUNT(*) AS total_products,
                COALESCE(SUM(stock <= min_stock), 0) AS low_stock,
                COALESCE(SUM(expiry_date BETWEEN CURDATE() AND CURDATE() + INTERVAL ? DAY), 0) AS expiring,
                COALESCE(SUM(expiry_date < CURDATE()), 0) AS expired
           FROM products
          WHERE store_id = ? AND is_active = 1',
        [$warnDays, $storeId]
    );

    // Barang keluar (terjual) & omzet 7 hari terakhir, termasuk hari tanpa penjualan.
    $from = date('Y-m-d', strtotime('-6 days'));
    $rows = db_all(
        'SELECT DATE(s.created_at) AS d, SUM(s.total_items) AS qty, SUM(s.total) AS revenue, COUNT(*) AS transactions
           FROM sales s
          WHERE s.store_id = ? AND s.created_at >= ?
          GROUP BY DATE(s.created_at)',
        [$storeId, $from]
    );
    $byDate = array_column($rows, null, 'd');
    $week = [];
    for ($i = 6; $i >= 0; $i--) {
        $d = date('Y-m-d', strtotime("-$i days"));
        $week[] = [
            'date'         => $d,
            'qty'          => (int) ($byDate[$d]['qty'] ?? 0),
            'revenue'      => (int) ($byDate[$d]['revenue'] ?? 0),
            'transactions' => (int) ($byDate[$d]['transactions'] ?? 0),
        ];
    }
    $today = end($week);

    $notifications = build_notifications($storeId, $warnDays);

    return [
        'counts' => array_map('intval', $counts),
        'week'   => array_map(function ($day) use ($user) {
            // Omzet hanya untuk pemilik.
            if (!is_owner($user)) {
                unset($day['revenue']);
            }
            return $day;
        }, $week),
        'today' => [
            'transactions' => $today['transactions'],
            'qty'          => $today['qty'],
            'revenue'      => is_owner($user) ? $today['revenue'] : null,
        ],
        'notifications'      => array_slice($notifications, 0, 5),
        'notification_count' => count($notifications),
    ];
}

function notifications_list(): array
{
    $user = auth_user();
    $storeId = (int) $user['store_id'];
    $items = build_notifications($storeId, store_warn_days($storeId));
    return ['items' => $items, 'count' => count($items)];
}

/**
 * Notifikasi dihitung langsung dari kondisi barang (tidak disimpan),
 * jadi selalu sesuai stok & tanggal terbaru. Urutan: paling mendesak dulu.
 */
function build_notifications(int $storeId, int $warnDays): array
{
    $rows = db_all(
        'SELECT id, name, stock, min_stock, expiry_date, DATEDIFF(expiry_date, CURDATE()) AS days_left
           FROM products
          WHERE store_id = ? AND is_active = 1
            AND (stock <= min_stock OR expiry_date <= CURDATE() + INTERVAL ? DAY)',
        [$storeId, $warnDays]
    );

    $items = [];
    foreach ($rows as $p) {
        $daysLeft = $p['days_left'] === null ? null : (int) $p['days_left'];
        if ($daysLeft !== null && $daysLeft < 0 && $p['stock'] > 0) {
            $items[] = notif($p, 'kedaluwarsa', 1, 'Sudah kedaluwarsa ' . abs($daysLeft) . ' hari. Segera tarik dari rak.');
        } elseif ($daysLeft !== null && $daysLeft >= 0 && $daysLeft <= $warnDays && $p['stock'] > 0) {
            $text = $daysLeft === 0 ? 'Kedaluwarsa hari ini.' : "Kedaluwarsa dalam $daysLeft hari.";
            $items[] = notif($p, 'hampir', 3, $text, $daysLeft);
        }
        if ($p['stock'] <= 0) {
            $items[] = notif($p, 'habis', 2, 'Stok habis. Lakukan barang masuk.');
        } elseif ($p['stock'] <= $p['min_stock']) {
            $items[] = notif($p, 'menipis', 4, "Stok tersisa {$p['stock']} (minimum {$p['min_stock']}).");
        }
    }
    usort($items, fn ($a, $b) => [$a['priority'], $a['sort']] <=> [$b['priority'], $b['sort']]);
    return array_map(function ($n) {
        unset($n['priority'], $n['sort']);
        return $n;
    }, $items);
}

function notif(array $p, string $type, int $priority, string $message, int $sort = 0): array
{
    return [
        'id'         => "$type-{$p['id']}",
        'type'       => $type,
        'product_id' => (int) $p['id'],
        'title'      => $p['name'],
        'message'    => $message,
        'priority'   => $priority,
        'sort'       => $sort,
    ];
}
