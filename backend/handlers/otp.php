<?php

// Kode OTP verifikasi email (dikirim lewat SMTP, lihat lib/mailer.php).
const OTP_PURPOSE_VERIFY = 'verifikasi_email';
const OTP_LENGTH = 6;
const OTP_TTL_MINUTES = 10;
const OTP_RESEND_SECONDS = 60;
const OTP_MAX_PER_HOUR = 5;
const OTP_MAX_ATTEMPTS = 5;

function otp_hash(string $code): string
{
    return hash('sha256', $code);
}

/** "budi.santoso@email.com" → "bu*********@email.com" */
function mask_email(string $email): string
{
    [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');
    $keep = mb_substr($local, 0, min(2, mb_strlen($local)));
    return $keep . str_repeat('*', max(1, mb_strlen($local) - mb_strlen($keep))) . '@' . $domain;
}

/** Kode aktif terakhir milik user (belum dipakai & belum kedaluwarsa). */
function otp_latest(int $userId): ?array
{
    return db_one(
        'SELECT *, TIMESTAMPDIFF(SECOND, created_at, NOW()) AS age_seconds
           FROM email_otps
          WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL AND expires_at > NOW()
          ORDER BY id DESC LIMIT 1',
        [$userId, OTP_PURPOSE_VERIFY]
    );
}

function otp_status_payload(array $user, ?array $otp, bool $sent): array
{
    $age = $otp ? (int) $otp['age_seconds'] : OTP_RESEND_SECONDS;
    return [
        'sent'           => $sent,
        'email'          => mask_email((string) $user['email']),
        'resend_in'      => max(0, OTP_RESEND_SECONDS - $age),
        'expires_in'     => $otp ? max(0, strtotime($otp['expires_at']) - time()) : 0,
        'code_length'    => OTP_LENGTH,
        'email_verified' => $user['email_verified_at'] !== null,
    ];
}

/**
 * POST /auth/email/otp — kirim kode verifikasi ke email user yang login.
 * Bila kode terakhir masih baru (< 60 detik) dan `force` tidak diisi, tidak mengirim ulang.
 */
function auth_email_otp_send(): array
{
    $user = auth_user();
    if ($user['email_verified_at'] !== null) {
        return otp_status_payload($user, null, false);
    }
    if (!$user['email']) {
        throw new HttpError(422, 'Akun ini belum memiliki email. Isi email di menu Pengaturan terlebih dahulu.');
    }

    $force = (bool) (input()['force'] ?? false);
    $latest = otp_latest((int) $user['id']);
    if ($latest && $latest['email'] === $user['email'] && ((int) $latest['age_seconds'] < OTP_RESEND_SECONDS || !$force)) {
        // Kode sebelumnya masih berlaku: jangan kirim ulang tanpa diminta.
        return otp_status_payload($user, $latest, false);
    }

    $sentLastHour = (int) db_value(
        'SELECT COUNT(*) FROM email_otps WHERE user_id = ? AND purpose = ? AND created_at > NOW() - INTERVAL 1 HOUR',
        [$user['id'], OTP_PURPOSE_VERIFY]
    );
    if ($sentLastHour >= OTP_MAX_PER_HOUR) {
        throw new HttpError(429, 'Terlalu sering meminta kode. Coba lagi dalam 1 jam.');
    }
    if (!mail_configured()) {
        throw new HttpError(503, 'Pengiriman email belum diatur oleh pengelola aplikasi. Silakan coba lagi nanti.');
    }

    $code = str_pad((string) random_int(0, 10 ** OTP_LENGTH - 1), OTP_LENGTH, '0', STR_PAD_LEFT);
    try {
        send_mail(
            (string) $user['email'],
            (string) $user['full_name'],
            "Kode verifikasi Fiveora: $code",
            otp_email_html($code, (string) $user['full_name']),
            otp_email_text($code, (string) $user['full_name'])
        );
    } catch (RuntimeException $e) {
        error_log('[Fiveora] Gagal kirim OTP: ' . $e->getMessage());
        $detail = config('debug') ? ' (' . $e->getMessage() . ')' : '';
        throw new HttpError(502, 'Email verifikasi gagal dikirim. Periksa alamat email Anda atau coba lagi beberapa saat lagi.' . $detail);
    }

    // Kode lama tidak berlaku lagi setelah kode baru terkirim.
    db_run(
        'UPDATE email_otps SET consumed_at = NOW() WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL',
        [$user['id'], OTP_PURPOSE_VERIFY]
    );
    db_insert(
        'INSERT INTO email_otps (user_id, purpose, email, code_hash, expires_at) VALUES (?, ?, ?, ?, NOW() + INTERVAL ' . OTP_TTL_MINUTES . ' MINUTE)',
        [$user['id'], OTP_PURPOSE_VERIFY, $user['email'], otp_hash($code)]
    );
    // Bersihkan riwayat kode yang sudah lama.
    db_run('DELETE FROM email_otps WHERE user_id = ? AND created_at < NOW() - INTERVAL 1 DAY', [$user['id']]);

    return otp_status_payload($user, otp_latest((int) $user['id']), true);
}

/** POST /auth/email/verify — cocokkan kode, lalu tandai email terverifikasi. */
function auth_email_otp_verify(): array
{
    $user = auth_user();
    if ($user['email_verified_at'] !== null) {
        return session_payload($user);
    }
    $code = preg_replace('/\D/', '', (string) (input()['code'] ?? ''));
    if (strlen($code) !== OTP_LENGTH) {
        throw new HttpError(422, 'Masukkan ' . OTP_LENGTH . ' digit kode verifikasi.', ['code' => 'Masukkan ' . OTP_LENGTH . ' digit kode verifikasi.']);
    }

    $otp = otp_latest((int) $user['id']);
    if (!$otp || $otp['email'] !== $user['email']) {
        throw new HttpError(422, 'Kode sudah kedaluwarsa. Minta kode baru.', ['code' => 'Kode sudah kedaluwarsa. Minta kode baru.']);
    }
    // "Pesan" satu jatah percobaan secara atomik (sengaja di luar transaksi agar
    // hitungan percobaan salah tidak ikut di-rollback).
    $reserved = db_run(
        'UPDATE email_otps SET attempts = attempts + 1 WHERE id = ? AND consumed_at IS NULL AND attempts < ?',
        [$otp['id'], OTP_MAX_ATTEMPTS]
    )->rowCount();
    if (!$reserved) {
        throw new HttpError(429, 'Terlalu banyak percobaan. Minta kode baru.', ['code' => 'Terlalu banyak percobaan. Minta kode baru.']);
    }
    if (!hash_equals($otp['code_hash'], otp_hash($code))) {
        $left = OTP_MAX_ATTEMPTS - (int) $otp['attempts'] - 1;
        $msg = $left > 0 ? "Kode salah. Sisa $left kali percobaan." : 'Kode salah. Minta kode baru.';
        throw new HttpError(422, $msg, ['code' => $msg]);
    }

    db_transaction(function () use ($user, $otp) {
        db_run('UPDATE email_otps SET consumed_at = NOW() WHERE id = ?', [$otp['id']]);
        db_run('UPDATE users SET email_verified_at = NOW() WHERE id = ?', [$user['id']]);
    });
    return session_payload(db_one('SELECT * FROM users WHERE id = ?', [$user['id']]));
}

function otp_email_text(string $code, string $name): string
{
    return "Halo $name,\n\n"
        . "Kode verifikasi email akun Fiveora POS Anda:\n\n    $code\n\n"
        . 'Kode berlaku ' . OTP_TTL_MINUTES . " menit. Jangan berikan kode ini kepada siapa pun, termasuk yang mengaku dari Fiveora.\n\n"
        . "Bila Anda tidak merasa mendaftar, abaikan email ini.\n\n— Fiveora POS";
}

function otp_email_html(string $code, string $name): string
{
    $n = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
    $ttl = OTP_TTL_MINUTES;
    $year = date('Y');
    // Kode ditulis sebagai satu teks utuh (bukan sel per digit) agar mudah disalin
    // dan dikenali otomatis oleh aplikasi email; jarak antardigit lewat letter-spacing.
    // Teks pratinjau (preheader) tampil di daftar kotak masuk, tidak di isi email.
    return <<<HTML
<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Kode Verifikasi Fiveora</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f1f5f9">Kode verifikasi Anda {$code}, berlaku {$ttl} menit.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f5f9">
<tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:440px">
    <tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-top:4px solid #2563eb;border-radius:16px;padding:28px 24px">
      <div style="font-size:22px;line-height:28px;font-weight:700;color:#2563eb">Fiveora</div>
      <h1 style="margin:20px 0 8px;font-size:20px;line-height:28px;font-weight:700;color:#0f172a">Kode Verifikasi Email</h1>
      <p style="margin:0;font-size:15px;line-height:23px;color:#475569">Halo {$n}, masukkan kode berikut di aplikasi Fiveora POS untuk memverifikasi email akun Anda.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
        <tr><td align="center" style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:16px 8px">
          <div style="font-family:'Courier New',Courier,monospace;font-size:34px;line-height:40px;font-weight:700;letter-spacing:10px;color:#1d4ed8;padding-left:10px">{$code}</div>
          <div style="margin-top:6px;font-size:12px;line-height:16px;color:#64748b">Berlaku {$ttl} menit</div>
        </td></tr>
      </table>
      <p style="margin:0 0 12px;font-size:13px;line-height:20px;color:#475569"><b style="color:#0f172a">Jangan berikan kode ini kepada siapa pun</b>, termasuk yang mengaku dari Fiveora.</p>
      <p style="margin:0;font-size:12px;line-height:18px;color:#94a3b8">Bila Anda tidak merasa mendaftar di Fiveora POS, abaikan email ini. Akun tidak akan aktif tanpa kode di atas.</p>
    </td></tr>
    <tr><td align="center" style="padding:16px 12px 0;font-size:11px;line-height:16px;color:#94a3b8">
      Email otomatis dari Fiveora POS, mohon tidak membalas email ini.<br>&copy; {$year} Fiveora
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
HTML;
}
