<?php

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_MINUTES = 5;
const DEFAULT_CATEGORIES = ['Makanan', 'Minuman', 'Snack', 'Kebutuhan Rumah', 'Lainnya'];

function auth_login(): array
{
    $v = new Validator(input());
    $username = $v->str('username', 'Username', 50);
    $password = $v->str('password', 'Password', 72);
    $v->check();

    $user = db_one('SELECT * FROM users WHERE username = ?', [mb_strtolower($username)]);
    if ($user && $user['locked_until'] && strtotime($user['locked_until']) > time()) {
        $minutes = max(1, (int) ceil((strtotime($user['locked_until']) - time()) / 60));
        throw new HttpError(429, "Terlalu banyak percobaan gagal. Coba lagi dalam $minutes menit.");
    }
    if (!$user || !password_verify($password, $user['password_hash'])) {
        if ($user) {
            $fails = (int) $user['failed_login_count'] + 1;
            if ($fails >= MAX_LOGIN_ATTEMPTS) {
                db_run('UPDATE users SET failed_login_count = 0, locked_until = NOW() + INTERVAL ' . LOCK_MINUTES . ' MINUTE WHERE id = ?', [$user['id']]);
            } else {
                db_run('UPDATE users SET failed_login_count = ? WHERE id = ?', [$fails, $user['id']]);
            }
        }
        throw new HttpError(401, 'Username atau password salah.', ['password' => 'Username atau password salah.']);
    }
    if (!$user['is_active']) {
        throw new HttpError(403, 'Akun Anda dinonaktifkan. Hubungi pemilik toko.');
    }

    $newHash = password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)
        ? password_hash($password, PASSWORD_DEFAULT)
        : $user['password_hash'];
    db_run(
        'UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = NOW(), password_hash = ? WHERE id = ?',
        [$newHash, $user['id']]
    );

    return session_payload($user, issue_token((int) $user['id']));
}

/** Validasi data pemilik (langkah 1 pendaftaran). */
function validate_owner(Validator $v): array
{
    $owner = [
        'full_name' => $v->str('full_name', 'Nama lengkap', 100, true, 3),
        'email'     => $v->email('email', 'Email'),
        'phone'     => $v->mobile('phone', 'Nomor HP'),
        'username'  => $v->username('username'),
        'password'  => $v->password('password', 'password_confirmation'),
    ];
    if ($owner['username'] && !isset($v->errors['username']) && username_taken($owner['username'])) {
        $v->error('username', 'Username sudah dipakai. Coba yang lain.');
    }
    if ($owner['email'] && !isset($v->errors['email']) && email_taken($owner['email'])) {
        $v->error('email', 'Email sudah terdaftar. Silakan masuk.');
    }
    return $owner;
}

function username_taken(string $username, ?int $exceptId = null): bool
{
    return (bool) db_value('SELECT COUNT(*) FROM users WHERE username = ? AND id <> ?', [$username, $exceptId ?? 0]);
}

function email_taken(string $email, ?int $exceptId = null): bool
{
    return (bool) db_value('SELECT COUNT(*) FROM users WHERE email = ? AND id <> ?', [$email, $exceptId ?? 0]);
}

function auth_register_check(): array
{
    $v = new Validator(input());
    validate_owner($v);
    $v->check();
    return ['ok' => true];
}

function auth_register(): array
{
    $data = input();
    $v = new Validator($data['owner'] ?? []);
    $owner = validate_owner($v);
    $v->check();

    $s = new Validator($data['store'] ?? []);
    $store = [
        'name'    => $s->str('name', 'Nama toko', 100, true, 3),
        'address' => $s->str('address', 'Alamat toko', 255, true, 5),
        'city'    => $s->str('city', 'Kota', 100),
        'phone'   => $s->phone('phone', 'Nomor telepon toko'),
    ];
    if (!$s->bool('agree_terms')) {
        $s->error('agree_terms', 'Anda harus menyetujui Syarat & Ketentuan.');
    }
    $s->check();

    $userId = db_transaction(function () use ($owner, $store) {
        $storeId = db_insert(
            'INSERT INTO stores (name, address, city, phone, tagline) VALUES (?, ?, ?, ?, ?)',
            [$store['name'], $store['address'], $store['city'], $store['phone'], 'Mudah, dekat, lengkap']
        );
        foreach (DEFAULT_CATEGORIES as $name) {
            db_run('INSERT INTO categories (store_id, name) VALUES (?, ?)', [$storeId, $name]);
        }
        return db_insert(
            "INSERT INTO users (store_id, role, full_name, username, email, phone, password_hash, last_login_at)
             VALUES (?, 'owner', ?, ?, ?, ?, ?, NOW())",
            [$storeId, $owner['full_name'], $owner['username'], $owner['email'], $owner['phone'],
             password_hash($owner['password'], PASSWORD_DEFAULT)]
        );
    });

    $user = db_one('SELECT * FROM users WHERE id = ?', [$userId]);
    return session_payload($user, issue_token($userId));
}

function auth_me(): array
{
    return session_payload(auth_user());
}

function auth_logout(): array
{
    $token = bearer_token();
    if ($token) {
        db_run('DELETE FROM auth_tokens WHERE token_hash = ?', [hash('sha256', $token)]);
    }
    return ['ok' => true];
}

function auth_update_profile(): array
{
    $user = auth_user();
    $v = new Validator(input());
    $fullName = $v->str('full_name', 'Nama lengkap', 100, true, 3);
    // Email wajib untuk pemilik (dipakai untuk OTP / pemulihan akun nanti).
    $email = $v->email('email', 'Email', is_owner($user));
    $phone = $v->mobile('phone', 'Nomor HP', false);
    if ($email && !isset($v->errors['email']) && email_taken($email, (int) $user['id'])) {
        $v->error('email', 'Email sudah dipakai akun lain.');
    }
    $v->check();

    $emailChanged = $email !== $user['email'];
    db_run(
        'UPDATE users SET full_name = ?, email = ?, phone = ?' . ($emailChanged ? ', email_verified_at = NULL' : '') . ' WHERE id = ?',
        [$fullName, $email, $phone, $user['id']]
    );
    return session_payload(db_one('SELECT * FROM users WHERE id = ?', [$user['id']]));
}

function auth_change_password(): array
{
    $user = auth_user();
    $v = new Validator(input());
    $current = $v->str('current_password', 'Password saat ini', 72);
    $new = $v->password('password', 'password_confirmation', 'Password baru');
    $v->check();

    if (!password_verify($current, $user['password_hash'])) {
        throw new HttpError(422, 'Password saat ini salah.', ['current_password' => 'Password saat ini salah.']);
    }
    db_run('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), $user['id']]);
    // Keluarkan sesi di perangkat lain.
    revoke_user_tokens((int) $user['id'], bearer_token());
    return ['ok' => true];
}
