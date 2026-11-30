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

    // true hanya saat pengembangan; menampilkan detail error di respons.
    'debug' => false,
];
