# Fiveora POS

Sistem kasir (POS) dan manajemen stok untuk minimarket. Dirancang untuk **iPad dan HP**, tetap nyaman di desktop.

- **Frontend:** React 19 + Tailwind CSS 4 (Vite)
- **Backend:** PHP vanilla (PHP 8.0+), tanpa framework/Composer
- **Database:** MySQL 5.7+ / MariaDB 10.3+

```
SystemPOS/
├── database/
│   ├── schema.sql        # struktur tabel (wajib)
│   ├── contoh_data.sql   # data demo (opsional)
│   └── migrasi_*.sql     # perubahan untuk database yang sudah berjalan
├── backend/              # API PHP → di hosting menjadi folder /api
│   ├── index.php         # router
│   ├── config.example.php
│   ├── lib/              # koneksi DB, auth, validasi
│   ├── handlers/         # endpoint per fitur
│   └── uploads/products/ # foto barang hasil unggahan
└── frontend/             # aplikasi React
    └── src/pages/        # halaman-halaman
```

## 1. Database

1. Buat database kosong (lokal via phpMyAdmin XAMPP, atau lewat panel hosting).
2. Jalankan `database/schema.sql` di database tersebut.
3. (Opsional) Jalankan `database/contoh_data.sql` untuk data demo.
   Akun demo, semua password `demo1234`: pemilik `andi`, kasir `siti.kasir` dan `doni.kasir`.
4. (Opsional, disarankan) Jalankan `database/katalog_produk.sql`: katalog ±24 ribu barcode barang minimarket. Saat Tambah Barang, nama barang terisi otomatis setelah barcode di-scan. File ini aman dijalankan ulang, dan juga bisa dijalankan pada database yang sudah berisi data (membuat tabelnya sendiri).
   Bila daftar produk di `database/daftarProduk/` diperbarui, buat ulang file SQL-nya: `cd database/daftarProduk && node buat_katalog.mjs`.

**Database yang sudah berjalan** (dibuat dari `schema.sql` versi lama): cukup jalankan file migrasi yang belum pernah dijalankan, berurutan. Jangan jalankan ulang `schema.sql`, karena file itu menghapus semua tabel.
- `migrasi_001_foto_barang.sql`: menambah kolom foto barang.
- `migrasi_002_otp_email.sql`: menambah tabel kode OTP verifikasi email.

> File SQL sengaja tidak berisi `CREATE DATABASE`, karena hosting gratisan biasanya sudah menentukan nama database (misal `if0_12345678_pos`).

## 2. Menjalankan di komputer (XAMPP)

```bash
# Terminal 1 – API (pastikan MySQL XAMPP menyala)
cd backend
#   cek backend/config.php: host, port, nama DB, user, password
php -S 127.0.0.1:8000 index.php   # "index.php" di akhir wajib, tanpa itu foto barang 404

# Terminal 2 – Frontend
cd frontend
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite (misal `http://localhost:5173`). Request `/api` otomatis diteruskan ke `127.0.0.1:8000`.

Untuk mencoba di iPad/HP satu jaringan Wi-Fi, buka `http://IP-KOMPUTER:<port>`.

**Scan barcode di HTTP:** browser memblokir kamera *live* di situs non-HTTPS. Pilihannya:
- **Foto Barcode** (otomatis muncul di HTTP): potret barcode dengan kamera bawaan, kode dibaca dari foto. Berfungsi di semua HP/iPad.
- **`npm run dev:https`**: dev server memakai HTTPS (sertifikat self-signed). Buka `https://IP-KOMPUTER:<port>`, pilih *Lanjutkan/Visit website* pada peringatan sertifikat, dan kamera live bisa dipakai.
- Ketik kode manual, atau scanner USB/Bluetooth.

## 3. Upload ke hosting gratisan (contoh: InfinityFree)

Frontend dan API ditaruh di **domain yang sama**: frontend di root, API di `/api`.

1. Siapkan paket upload:
   ```bash
   cd frontend
   npm run bundle
   ```
   Hasilnya ada di folder `deploy/`:
   ```
   deploy/
   ├── .htaccess, index.html, assets/ ...   ← aplikasi React
   └── api/                                  ← backend PHP
   ```
2. Upload **isi** folder `deploy/` ke `htdocs/` lewat File Manager atau FTP. File `.htaccess` ikut ter-upload (file tersembunyi).
3. Di server, salin `htdocs/api/config.example.php` menjadi `htdocs/api/config.php`, lalu isi:
   - `host`: MySQL Hostname dari panel (misal `sql123.infinityfree.com`)
   - `name`, `user`, `password`: dari menu MySQL Databases
   - `debug`: biarkan `false`
   - `mail`: data SMTP untuk mengirim kode OTP email (lihat [Email OTP](#email-otp-smtp)).
4. Jalankan `schema.sql` lewat phpMyAdmin hosting.
   Saat memperbarui aplikasi yang sudah berjalan, jalankan file `migrasi_*.sql` yang baru saja, dan **jangan hapus folder `htdocs/api/uploads/`** (berisi foto barang). Paket `deploy/` tidak membawa foto dari komputer Anda, jadi upload ulang tidak menimpa foto di server.
5. **Aktifkan SSL/HTTPS gratis** di panel hosting. Tanpa HTTPS, kamera scan barcode tidak bisa dipakai.
6. Buka domain Anda, lalu daftar akun pemilik toko.

Di iPad/HP, aplikasi bisa dipasang ke layar utama: Safari → Bagikan → *Tambah ke Layar Utama*.

### Catatan hosting gratisan
- Request `PUT` dan `DELETE` dikirim sebagai `POST` + header `X-HTTP-Method-Override`, karena sebagian hosting memblokirnya.
- Header `Authorization` dipulihkan lewat `.htaccess`. Sebagai cadangan, token juga diterima lewat header `X-Auth-Token`.
- Foto barang disimpan sebagai file di `api/uploads/products/`. Folder itu harus bisa ditulisi PHP (di InfinityFree sudah bisa secara bawaan). Foto diperkecil di browser (JPEG maks. 800px, sekitar 50–150 KB), jadi server tidak butuh ekstensi GD.
- Proteksi anti-bot InfinityFree memakai cookie `__test`. Bila cookie itu belum ada atau kedaluwarsa (sering di Safari iPhone), API membalas halaman pengecekan, dan aplikasi otomatis memuat ulang halaman sekali untuk memperbaruinya. Bila tetap gagal, browser memblokir cookie: matikan "Blokir Semua Cookie" di pengaturan Safari.
- Jangan memisahkan domain frontend dan API di InfinityFree: proteksi bot mereka memblokir request API lintas domain. Jika terpaksa memakai domain terpisah, isi `cors_origins` di `config.php`.

### Email OTP (SMTP)
Setelah mendaftar, pemilik toko **wajib** memasukkan 6 digit kode yang dikirim ke emailnya sebelum bisa memakai aplikasi (berlaku juga saat masuk dan setelah mengganti email). Di halaman verifikasi pemilik bisa membetulkan alamat email yang salah ketik atau keluar. Kasir tidak wajib verifikasi karena emailnya opsional. **Pastikan SMTP sudah berfungsi sebelum memperbarui aplikasi**: pemilik yang emailnya belum terverifikasi tidak bisa masuk ke aplikasi tanpa kode. Email dikirim langsung lewat SMTP oleh `api/lib/mailer.php`, tanpa Composer/PHPMailer. Contoh dengan SumoPod Email SMTP:

1. Di dashboard SumoPod → **Email SMTP → Custom Domain**, tambahkan domain Anda lalu pasang record DNS (SPF/DKIM) yang diberikan sampai statusnya terverifikasi.
2. Ambil username & password SMTP di tab **Credentials**.
3. Isi bagian `mail` di `config.php`:
   ```php
   'mail' => [
       'host'       => 'smtp.sumopod.com',
       'port'       => 465,
       'encryption' => 'ssl',
       'username'   => 'USERNAME_SMTP',
       'password'   => 'PASSWORD_SMTP',
       'from_email' => 'noreply@domainanda.com', // domain yang sudah diverifikasi
       'from_name'  => 'Fiveora POS',
   ],
   ```
4. Jalankan `migrasi_002_otp_email.sql` (database lama) atau `schema.sql` terbaru (database baru).

Kode berlaku 10 menit, bisa dikirim ulang setelah 60 detik (maks. 5 kode per jam), dan dikunci setelah 5 kali salah. Bila SMTP belum diisi, halaman verifikasi menampilkan pesan bahwa pengiriman email belum diatur. Untuk melihat penyebab gagal kirim saat uji coba, set `debug` ke `true` sementara.

## Hak akses

| Fitur | Pemilik | Kasir |
|---|:-:|:-:|
| Beranda (stok, grafik) | ✓ (+ omzet) | ✓ (tanpa omzet) |
| Kasir & struk | ✓ | ✓ |
| Barang Masuk | ✓ | ✓ |
| Riwayat transaksi & stok | ✓ | ✓ |
| Lihat data barang | ✓ | ✓ |
| Tambah/ubah/hapus barang, sesuaikan stok | ✓ | – |
| Kategori, data toko | ✓ | – |
| Kelola akun kasir | ✓ | – |

## Penyesuaian terhadap desain Figma

Bagian yang dinilai janggal atau kurang lengkap dan sudah diperbaiki:

1. **Pendaftaran Berhasil → Beranda.** Di flow tidak ada lanjutan. Sekarang pengguna langsung masuk (auto-login) dan ada tombol *Masuk ke Beranda*.
2. **Peran pemilik dan kasir.** Pembatasan diterapkan di backend (bukan sekadar disembunyikan di tampilan), sesuai kotak *Hak Akses: Kasir* di wireframe.
3. **Tambah Barang bisa diakses kapan saja** lewat tombol `+`, tidak hanya saat pencarian gagal.
4. **"Ubah Data Barang" tidak lagi mengarah ke Barang Masuk.** Ubah = edit data barang. Barang Masuk = tambah stok. Ada juga **Sesuaikan Stok** (stock opname) untuk barang rusak atau hilang, dengan alasan tercatat.
5. **Kasir:** barang masuk ke keranjang (bukan ke halaman Detail Barang). Ditambahkan juga:
   - langkah **Pembayaran**: tunai, QRIS, atau transfer, dengan hitung kembalian
   - cek stok sebelum transaksi disimpan
   - pesan untuk barcode yang tidak dikenali
   - scan langsung masuk keranjang: kamera tertutup sendiri begitu barang ditemukan, dan tetap terbuka bila barcode tidak dikenali
   - dukungan scanner USB/Bluetooth
6. **Konfirmasi simpan kasir:** jika data ditolak server (misal username terpakai), pengguna kembali ke form dengan pesan error di field terkait. Tidak buntu lagi.
7. **Halaman yang belum ada di wireframe** dibuat: Pengaturan (profil, password, data toko, kategori), Bantuan, Profil Kasir (dilihat pemilik), Notifikasi, dan Detail Transaksi.
8. **Riwayat:** wireframe hanya menampilkan pergerakan stok (berlabel bahasa Inggris), sedangkan flow mengarah ke struk. Sekarang Riwayat punya dua tab: *Transaksi* (buka struk) dan *Pergerakan Stok*. Semua label berbahasa Indonesia.
9. **Hapus barang** memakai *soft delete*, supaya struk dan riwayat lama tetap utuh.
10. **Unduh PDF** diganti **Cetak / PDF**: memakai dialog cetak bawaan, yang bisa *Simpan sebagai PDF* atau mencetak ke printer struk.
11. **Keamanan:** password di-hash (bcrypt), token login disimpan sebagai hash, login dikunci 5 menit setelah 5 kali gagal, dan sesi kasir otomatis dikeluarkan saat dinonaktifkan atau password-nya diganti.

## Belum dikerjakan (rencana berikutnya)

- Lupa password via email untuk pemilik.
