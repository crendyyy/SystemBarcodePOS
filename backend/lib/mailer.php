<?php

/**
 * Pengirim email lewat SMTP tanpa Composer/PHPMailer (hosting gratisan).
 * Mendukung SSL langsung (port 465) dan STARTTLS (port 587), AUTH LOGIN,
 * serta isi multipart (teks + HTML) UTF-8.
 *
 * Konfigurasi di config.php → 'mail' (lihat config.example.php).
 */

function mail_config(): array
{
    $c = config('mail', []);
    return [
        'host'       => (string) ($c['host'] ?? ''),
        'port'       => (int) ($c['port'] ?? 465),
        'encryption' => strtolower((string) ($c['encryption'] ?? 'ssl')), // ssl | tls | none
        'username'   => (string) ($c['username'] ?? ''),
        'password'   => (string) ($c['password'] ?? ''),
        'from_email' => (string) ($c['from_email'] ?? ''),
        'from_name'  => (string) ($c['from_name'] ?? 'Fiveora POS'),
        'timeout'    => (int) ($c['timeout'] ?? 15),
    ];
}

function mail_configured(): bool
{
    $c = mail_config();
    return $c['host'] !== '' && $c['username'] !== '' && $c['password'] !== ''
        && filter_var($c['from_email'], FILTER_VALIDATE_EMAIL) !== false;
}

/** Encode header UTF-8 (RFC 2047) bila mengandung karakter non-ASCII. */
function mail_encode_header(string $text): string
{
    return preg_match('/[^\x20-\x7E]/', $text) ? '=?UTF-8?B?' . base64_encode($text) . '?=' : $text;
}

function mail_address(string $email, string $name = ''): string
{
    $name = trim(str_replace(['"', "\r", "\n"], '', $name));
    return $name === '' ? "<$email>" : mail_encode_header($name) . " <$email>";
}

/**
 * Kirim satu email. Melempar RuntimeException bila gagal
 * (pesannya teknis, untuk log; jangan ditampilkan apa adanya ke pengguna).
 */
function send_mail(string $toEmail, string $toName, string $subject, string $html, string $text): void
{
    $c = mail_config();
    if (!mail_configured()) {
        throw new RuntimeException('Konfigurasi SMTP belum lengkap.');
    }
    foreach ([$toEmail, $c['from_email']] as $addr) {
        if (filter_var($addr, FILTER_VALIDATE_EMAIL) === false || preg_match('/[\r\n]/', $addr)) {
            throw new RuntimeException("Alamat email tidak valid: $addr");
        }
    }

    $remote = ($c['encryption'] === 'ssl' ? 'ssl://' : 'tcp://') . $c['host'] . ':' . $c['port'];
    $context = stream_context_create(['ssl' => [
        'verify_peer'      => true,
        'verify_peer_name' => true,
        'SNI_enabled'      => true,
        'peer_name'        => $c['host'],
    ]]);
    $errno = 0;
    $errstr = '';
    $fp = @stream_socket_client($remote, $errno, $errstr, $c['timeout'], STREAM_CLIENT_CONNECT, $context);
    if (!$fp) {
        throw new RuntimeException("Tidak dapat terhubung ke SMTP {$c['host']}:{$c['port']} ($errno $errstr)");
    }
    stream_set_timeout($fp, $c['timeout']);

    try {
        smtp_expect($fp, 220);
        $hostname = preg_replace('/[^a-z0-9.\-]/i', '', $_SERVER['SERVER_NAME'] ?? '') ?: 'localhost';
        smtp_cmd($fp, "EHLO $hostname", 250);

        if ($c['encryption'] === 'tls') {
            smtp_cmd($fp, 'STARTTLS', 220);
            $method = STREAM_CRYPTO_METHOD_TLS_CLIENT;
            if (defined('STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT')) {
                $method |= STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT;
            }
            if (!stream_socket_enable_crypto($fp, true, $method)) {
                throw new RuntimeException('STARTTLS gagal.');
            }
            smtp_cmd($fp, "EHLO $hostname", 250);
        }

        smtp_cmd($fp, 'AUTH LOGIN', 334);
        smtp_cmd($fp, base64_encode($c['username']), 334, 'username');
        smtp_cmd($fp, base64_encode($c['password']), 235, 'password');

        smtp_cmd($fp, "MAIL FROM:<{$c['from_email']}>", 250);
        smtp_cmd($fp, "RCPT TO:<$toEmail>", [250, 251]);
        smtp_cmd($fp, 'DATA', 354);

        $boundary = 'b_' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($c['from_email'], '@'), 1);
        $headers = [
            'Date: ' . date('r'),
            'From: ' . mail_address($c['from_email'], $c['from_name']),
            'To: ' . mail_address($toEmail, $toName),
            'Subject: ' . mail_encode_header($subject),
            'Message-ID: <' . bin2hex(random_bytes(16)) . "@$domain>",
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"$boundary\"",
        ];
        $body = "--$boundary\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($text))
            . "--$boundary\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html))
            . "--$boundary--\r\n";
        // Isi base64 tidak pernah diawali titik, jadi dot-stuffing tidak diperlukan.
        fwrite($fp, implode("\r\n", $headers) . "\r\n\r\n" . $body . "\r\n.\r\n");
        smtp_expect($fp, 250);

        smtp_cmd($fp, 'QUIT', 221);
    } finally {
        fclose($fp);
    }
}

/** Baca balasan SMTP (bisa multi-baris) dan cek kodenya. */
function smtp_expect($fp, $codes): string
{
    $codes = (array) $codes;
    $reply = '';
    while (($line = fgets($fp, 515)) !== false) {
        $reply .= $line;
        // Baris terakhir berformat "250 ..." (spasi), bukan "250-...".
        if (strlen($line) < 4 || $line[3] === ' ') {
            break;
        }
    }
    $code = (int) substr($reply, 0, 3);
    if (!in_array($code, $codes, true)) {
        throw new RuntimeException('SMTP membalas: ' . trim($reply ?: '(tidak ada balasan / timeout)'));
    }
    return $reply;
}

function smtp_cmd($fp, string $command, $codes, ?string $mask = null): string
{
    fwrite($fp, $command . "\r\n");
    try {
        return smtp_expect($fp, $codes);
    } catch (RuntimeException $e) {
        // Jangan bocorkan username/password ke log.
        $label = $mask ? "[$mask]" : $command;
        throw new RuntimeException("$label → " . $e->getMessage());
    }
}
