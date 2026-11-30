<?php

/** Kelola akun kasir (khusus pemilik). */

function find_cashier(int $id, int $storeId): array
{
    $user = db_one("SELECT * FROM users WHERE id = ? AND store_id = ? AND role = 'kasir'", [$id, $storeId]);
    if (!$user) {
        throw new HttpError(404, 'Pengguna tidak ditemukan.');
    }
    return $user;
}

function users_list(): array
{
    $owner = require_owner();
    $rows = db_all(
        "SELECT * FROM users WHERE store_id = ? AND role = 'kasir' ORDER BY is_active DESC, full_name",
        [$owner['store_id']]
    );
    return array_map('public_user', $rows);
}

function users_show(int $id): array
{
    $owner = require_owner();
    $user = public_user(find_cashier($id, (int) $owner['store_id']));
    $stats = db_one(
        'SELECT COUNT(*) AS transactions, COALESCE(SUM(total), 0) AS revenue,
                COALESCE(SUM(created_at >= CURDATE()), 0) AS transactions_today
           FROM sales WHERE user_id = ? AND created_at >= CURDATE() - INTERVAL 29 DAY',
        [$id]
    );
    $user['stats_30d'] = array_map('intval', $stats);
    return $user;
}

function validate_cashier(int $exceptId = 0, bool $passwordRequired = true): array
{
    $v = new Validator(input());
    $data = [
        'full_name' => $v->str('full_name', 'Nama lengkap', 100, true, 3),
        'phone'     => $v->mobile('phone', 'Nomor HP'),
        'email'     => $v->email('email', 'Email', false),
        'username'  => $v->username('username'),
        'password'  => $v->password('password', 'password_confirmation', 'Password', $passwordRequired),
        'is_active' => $v->bool('is_active', true),
    ];
    if ($data['username'] && !isset($v->errors['username']) && username_taken($data['username'], $exceptId)) {
        $v->error('username', 'Username sudah dipakai. Coba yang lain.');
    }
    if ($data['email'] && !isset($v->errors['email']) && email_taken($data['email'], $exceptId)) {
        $v->error('email', 'Email sudah dipakai akun lain.');
    }
    $v->check();
    return $data;
}

function users_create(): array
{
    $owner = require_owner();
    $d = validate_cashier();
    $id = db_insert(
        "INSERT INTO users (store_id, role, full_name, username, email, phone, password_hash, is_active)
         VALUES (?, 'kasir', ?, ?, ?, ?, ?, ?)",
        [$owner['store_id'], $d['full_name'], $d['username'], $d['email'], $d['phone'],
         password_hash($d['password'], PASSWORD_DEFAULT), $d['is_active'] ? 1 : 0]
    );
    return users_show($id);
}

function users_update(int $id): array
{
    $owner = require_owner();
    $current = find_cashier($id, (int) $owner['store_id']);
    $d = validate_cashier($id, false);

    $sql = 'UPDATE users SET full_name = ?, username = ?, email = ?, phone = ?, is_active = ?';
    $params = [$d['full_name'], $d['username'], $d['email'], $d['phone'], $d['is_active'] ? 1 : 0];
    if ($d['password']) {
        $sql .= ', password_hash = ?, failed_login_count = 0, locked_until = NULL';
        $params[] = password_hash($d['password'], PASSWORD_DEFAULT);
    }
    if ($d['email'] !== $current['email']) {
        $sql .= ', email_verified_at = NULL';
    }
    $params[] = $id;
    db_run("$sql WHERE id = ?", $params);

    // Nonaktif atau ganti password => paksa keluar dari semua perangkat.
    if (!$d['is_active'] || $d['password']) {
        revoke_user_tokens($id);
    }
    return users_show($id);
}
