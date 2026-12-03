<?php

function bearer_token(): ?string
{
    $header = request_header('Authorization');
    if ($header && preg_match('/^Bearer\s+([a-f0-9]{64})$/i', trim($header), $m)) {
        return strtolower($m[1]);
    }
    // Cadangan untuk hosting yang membuang header Authorization.
    $alt = request_header('X-Auth-Token');
    return $alt && preg_match('/^[a-f0-9]{64}$/i', $alt) ? strtolower($alt) : null;
}

function issue_token(int $userId): string
{
    $token = bin2hex(random_bytes(32));
    $days = (int) config('token_ttl_days', 30);
    db_run(
        "INSERT INTO auth_tokens (user_id, token_hash, expires_at) VALUES (?, ?, NOW() + INTERVAL $days DAY)",
        [$userId, hash('sha256', $token)]
    );
    // Bersihkan token kedaluwarsa milik user ini.
    db_run('DELETE FROM auth_tokens WHERE user_id = ? AND expires_at < NOW()', [$userId]);
    return $token;
}

function revoke_user_tokens(int $userId, ?string $exceptToken = null): void
{
    if ($exceptToken) {
        db_run('DELETE FROM auth_tokens WHERE user_id = ? AND token_hash <> ?', [$userId, hash('sha256', $exceptToken)]);
    } else {
        db_run('DELETE FROM auth_tokens WHERE user_id = ?', [$userId]);
    }
}

/** User yang sedang login; lempar 401 bila token tidak valid. */
function auth_user(): array
{
    static $user = null;
    if ($user !== null) {
        return $user;
    }
    $token = bearer_token();
    if (!$token) {
        throw new HttpError(401, 'Silakan masuk terlebih dahulu.');
    }
    $row = db_one(
        'SELECT u.*, t.id AS token_id
           FROM auth_tokens t
           JOIN users u ON u.id = t.user_id
          WHERE t.token_hash = ? AND t.expires_at > NOW()',
        [hash('sha256', $token)]
    );
    if (!$row) {
        throw new HttpError(401, 'Sesi Anda telah berakhir. Silakan masuk kembali.');
    }
    if (!$row['is_active']) {
        throw new HttpError(401, 'Akun Anda dinonaktifkan. Hubungi pemilik toko.');
    }
    if (must_verify_email($row) && empty($GLOBALS['allow_unverified'])) {
        throw new HttpError(403, 'Verifikasi email Anda terlebih dahulu dengan kode OTP.', [], 'email_belum_terverifikasi');
    }
    db_run('UPDATE auth_tokens SET last_used_at = NOW() WHERE id = ?', [$row['token_id']]);
    $user = $row;
    return $user;
}

/**
 * Pemilik toko wajib memverifikasi email (kode OTP) sebelum memakai aplikasi.
 * Kasir tidak wajib karena emailnya opsional.
 */
function must_verify_email(array $user): bool
{
    return $user['role'] === 'owner' && $user['email_verified_at'] === null;
}

function require_owner(): array
{
    $user = auth_user();
    if ($user['role'] !== 'owner') {
        throw new HttpError(403, 'Fitur ini hanya untuk pemilik toko.');
    }
    return $user;
}

function is_owner(array $user): bool
{
    return $user['role'] === 'owner';
}

function public_user(array $u): array
{
    return [
        'id'             => (int) $u['id'],
        'store_id'       => (int) $u['store_id'],
        'role'           => $u['role'],
        'full_name'      => $u['full_name'],
        'username'       => $u['username'],
        'email'          => $u['email'],
        'phone'          => $u['phone'],
        'is_active'      => (bool) $u['is_active'],
        'email_verified' => $u['email_verified_at'] !== null,
        'must_verify_email' => must_verify_email($u),
        'last_login_at'  => $u['last_login_at'],
        'created_at'     => $u['created_at'],
    ];
}

function public_store(array $s): array
{
    return [
        'id'                  => (int) $s['id'],
        'name'                => $s['name'],
        'address'             => $s['address'],
        'city'                => $s['city'],
        'phone'               => $s['phone'],
        'tagline'             => $s['tagline'],
        'expiry_warning_days' => (int) $s['expiry_warning_days'],
    ];
}

function load_store(int $storeId): array
{
    $store = db_one('SELECT * FROM stores WHERE id = ?', [$storeId]);
    if (!$store) {
        throw new HttpError(404, 'Toko tidak ditemukan.');
    }
    return $store;
}

function session_payload(array $user, ?string $token = null): array
{
    $payload = [
        'user'  => public_user($user),
        'store' => public_store(load_store((int) $user['store_id'])),
    ];
    if ($token !== null) {
        $payload['token'] = $token;
    }
    return $payload;
}
