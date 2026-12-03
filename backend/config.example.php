<?php
// Salin file ini menjadi config.php lalu isi sesuai data hosting Anda.
return [
    'db' => [
        'host'     => 'localhost',      // InfinityFree misalnya: sql123.infinityfree.com
        'port'     => 3306,
        'name'     => 'minimart_pos',   // nama database dari panel hosting
        'user'     => 'root',
        'password' => '',
    ],

    // Zona waktu toko. Dipakai PHP dan koneksi MySQL.
    'timezone'        => 'Asia/Jakarta',
    'timezone_offset' => '+07:00',

    // Masa berlaku token login (hari).
    'token_ttl_days' => 30,

    // Isi hanya bila frontend di-hosting di domain BERBEDA dengan API,
    // contoh: ['https://minimart.netlify.app']. Kosongkan bila satu domain.
    'cors_origins' => [],

    // Pengiriman email (kode OTP) lewat SMTP, contoh SumoPod Email SMTP.
    // Username & password ada di dashboard SumoPod → Email SMTP → Credentials.
    // from_email harus memakai domain yang sudah diverifikasi di tab Custom Domain
    // (record SPF/DKIM sudah dipasang di DNS domain), misal noreply@tokoanda.com.
    'mail' => [
        'host'       => 'smtp.sumopod.com',
        'port'       => 465,
        'encryption' => 'ssl',            // 'ssl' untuk port 465, 'tls' untuk port 587
        'username'   => '',
        'password'   => '',
        'from_email' => 'noreply@domainanda.com',
        'from_name'  => 'Fiveora POS',
        'timeout'    => 15,
    ],

    // true hanya saat pengembangan; menampilkan detail error di respons.
    'debug' => false,
];
