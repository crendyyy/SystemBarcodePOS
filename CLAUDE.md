# CLAUDE.md

Panduan untuk Claude (dan developer) yang bekerja di repo ini. Penjelasan untuk pengguna akhir & deployment ada di [README.md](README.md).

## Ringkasan proyek

MiniMart POS: kasir + manajemen stok minimarket, multi-toko (satu pemilik = satu toko, semua data terikat `store_id`).
Desain sumber: Figma `sgSJa9FC9WH6CdafmysjMP` (halaman *Wireframe* dan *User Flow*).

- `frontend/` — React 19 + Tailwind CSS 4 + react-router 7 (Vite). Bahasa: JavaScript/JSX, bukan TypeScript.
- `backend/` — PHP vanilla 8.0+ (tanpa framework/Composer). Di hosting menjadi folder `/api`.
- `database/` — `schema.sql` (struktur) & `contoh_data.sql` (data demo). Pengguna menjalankan SQL sendiri.

## Batasan yang WAJIB dijaga

- **Target hosting gratisan (InfinityFree-style, Apache + PHP + MySQL).** Jangan tambah dependensi server: tidak ada Composer, Node di server, Redis, cron, ekstensi PHP non-standar, atau fitur MySQL 8-only (window function, CHECK, JSON function). Tetap kompatibel PHP 8.0 (tidak pakai `enum`, `readonly`, tipe `never`).
- **Perubahan database = berikan file/query SQL**, jangan menjalankannya ke database pengguna. Jangan tambah `CREATE DATABASE`/`USE` (nama DB ditentukan hosting). Untuk perubahan pada DB yang sudah berjalan, buat file migrasi baru (misal `database/migrasi_002_xxx.sql`) dan perbarui juga `schema.sql`.
- **Prioritas tampilan: HP dan iPad**, desktop tetap layak. Uji di lebar 390px (HP), 820px (iPad portrait), 1180px (iPad landscape).
- **Frontend dan API satu domain** (API di `/api`). Base URL API di `frontend/src/lib/api.js` harus tetap default `'/api'`; jangan hardcode `http://localhost:...` (itu memecah build produksi dan memicu CORS). Untuk dev, ubah target proxy di `frontend/vite.config.js`.
- **OTP: hanya via email.** Jangan tambah WA/SMS. Email dikirim lewat SMTP buatan sendiri di `backend/lib/mailer.php` (tanpa PHPMailer/Composer); konfigurasi di `config.php` → `mail`.
- Seluruh teks UI, pesan error API, dan komentar kode dalam **Bahasa Indonesia**.

## Perintah

```bash
# Frontend (dari folder frontend/)
npm run dev          # dev server; /api di-proxy sesuai vite.config.js
npm run dev:https    # sama, tapi HTTPS self-signed (untuk uji kamera dari HP/iPad)
npm run build        # build ke frontend/dist
npm run bundle       # build + susun folder deploy/ (dist + backend sebagai api/, tanpa config.php)

# Backend (dari folder backend/) — butuh backend/config.php (salin dari config.example.php)
php -S localhost:<port> index.php
for f in index.php lib/*.php handlers/*.php; do php -l "$f"; done   # cek sintaks
```

Tidak ada test runner otomatis. Verifikasi dengan: `php -l`, `npm run build`, dan uji endpoint via curl / alur di browser.

Catatan lingkungan pengguna (Windows): XAMPP di `C:\xampp` (MariaDB 10.4). Port 5173 dan 8000 sering dipakai aplikasi lain milik pengguna — cek dulu sebelum memakai port, dan jangan mematikan proses yang bukan milik sesi ini.

## Arsitektur backend

- `index.php` — bootstrap, CORS, **daftar route** (array `$routes`), dispatch, penanganan error. `{id}` hanya angka. Handler dipanggil dengan parameter `int` dari URL dan **mengembalikan array** yang dibungkus menjadi `{"data": ...}`.
- Error: `throw new HttpError(status, pesan, errors[])` → `{"message", "errors"?}`. 422 untuk validasi (errors per field), 409 untuk konflik stok.
- `lib/db.php` — helper PDO: `db_one`, `db_all`, `db_value`, `db_insert`, `db_run`, `db_transaction`, `db_placeholders`. Prepared statement native (`EMULATE_PREPARES=false`) ⇒ pakai placeholder `?` posisional, dan **LIMIT/OFFSET disisipkan sebagai int**, bukan parameter.
- `lib/validator.php` — `Validator` (`str`, `int`, `date`, `email`, `mobile`, `username`, `password`, `in`, `bool`, lalu `check()`).
- `lib/auth.php` — token Bearer acak, disimpan sebagai SHA-256 di `auth_tokens`. `auth_user()`, `require_owner()`, `is_owner()`. Fallback header `X-Auth-Token`.
- `handlers/*.php` — satu file per fitur. Semua handler otomatis di-`require` lewat `glob`.
- PUT/DELETE dari frontend dikirim sebagai **POST + `X-HTTP-Method-Override`** (hosting gratisan sering memblokir PUT/DELETE). Pertahankan mekanisme ini.
- Zona waktu: PHP & sesi MySQL di-set dari config (`Asia/Jakarta`, `+07:00`).

### Aturan data penting
- **Setiap query harus difilter `store_id` milik user** (isolasi antar toko). Satu-satunya pengecualian: `product_catalog` (barcode → nama), data referensi bersama, read-only dari aplikasi.
- `product_catalog` diisi dari `database/katalog_produk.sql`, yang **dibuat** oleh `database/daftarProduk/buat_katalog.mjs` dari file TXT di folder itu (validasi digit cek GTIN, nol depan UPC dipulihkan, duplikat dipilih nama terlengkap). Jangan edit SQL-nya manual; ubah skrip lalu jalankan `node buat_katalog.mjs`. Pencarian katalog tidak memakai varian "tanpa digit cek" dari `barcode_candidates` (bisa cocok ke barcode barang lain).
- **Perubahan stok selalu lewat `stock_movements`** (tipe `awal`, `masuk`, `penjualan`, `penyesuaian`; `qty` bertanda; simpan `stock_after`). Jangan update `products.stock` tanpa mencatat pergerakan, dan lakukan di dalam `db_transaction` dengan `SELECT ... FOR UPDATE`.
- Barang dihapus secara **soft delete** (`is_active = 0`). `sale_items` menyalin nama/kode/harga agar struk lama tidak berubah.
- Nomor transaksi `TRX-YYMMDD-NNN` per toko; baris `stores` dikunci `FOR UPDATE` saat membuat penjualan.
- Notifikasi (stok menipis/habis, hampir/sudah kedaluwarsa) **dihitung saat diminta**, tidak disimpan.
- Hak akses: pemilik = semua. Kasir = beranda (tanpa omzet), kasir, barang masuk, riwayat, notifikasi, lihat barang. CRUD barang, kategori, data toko, kelola pengguna hanya pemilik — **cek di backend** dengan `require_owner()`, bukan hanya disembunyikan di UI.

## Arsitektur frontend

- `src/App.jsx` — semua route + guard (`RequireAuth`, `RequireOwner`, `GuestOnly`). Halaman di-lazy-load. Route utama memakai `<AppLayout />` (bottom nav di HP); sub-halaman memakai `<AppLayout showBottomNav={false} />`.
- `src/lib/api.js` — `api(path, { method, body, params })` mengembalikan `data`, melempar `ApiError` (`message`, `status`, `errors`). 401 otomatis logout.
- `src/lib/useApi.js` — `useApi(path, params)` untuk GET (`path = null` menunda), `useDebounce`.
- `src/lib/format.js` — `rupiah`, tanggal/jam `id-ID`, label (`ROLE_LABEL`, `PAYMENT_LABEL`, `MOVEMENT_LABEL`).
- Context: `AuthContext` (`user`, `store`, `isOwner`, `applySession`), `ToastContext` (`toast.success/error/info`), `NotificationContext` (badge lonceng; panggil `refresh()` setelah aksi yang mengubah stok).
- Komponen UI di `src/components/ui/` (`Button`, `Field`/`Input`/`MoneyInput`/`PasswordInput`, `Modal`/`ConfirmDialog`, `Feedback`, `Controls`). Layout: `PageHeader`, `PageBody`, `StickyFooter` + `StickyFooterSpacer` (`components/layout/PageHeader.jsx`).
- Responsif: HP = bottom nav + sticky footer; `md` (iPad portrait) = rail ikon kiri; `lg` = sidebar penuh. Kasir di `md+` = dua kolom (grid produk + panel keranjang).
- Scanner kamera: `components/BarcodeScanner.jsx` (html5-qrcode, di-lazy-import). Kamera live hanya jalan di HTTPS/localhost; di HTTP atau bila kamera gagal, otomatis beralih ke **Foto Barcode** (`<input type="file" capture>` + `scanFile`). `npm run dev:https` (plugin-basic-ssl) untuk uji kamera live via LAN. `StrictMode` sengaja tidak dipakai di `main.jsx` (kamera menyala dua kali).
- Lookup barcode (`products_lookup` → `barcode_candidates`) toleran: cocok persis dulu, lalu UPC-A↔EAN-13 (awalan 0) dan kode tanpa digit cek.
- Tambah Barang mengisi nama otomatis saat scan / Enter / blur kolom kode (hanya barcode angka 8–14 digit; sengaja tidak dipakai di Kasir). Urutan: (1) `GET /catalog/lookup` → tabel `product_catalog`, sekaligus memberi tahu bila barcode sudah dipakai barang toko ini; (2) bila tidak ada, **Open Food Facts** langsung dari browser (`lib/productCatalog.js`, `product_type=all`, CORS terbuka, tanpa API key). Nama yang diketik sendiri tidak ditimpa (ditampilkan sebagai saran).
- **Foto barang**: kolom `products.image` berisi nama file saja; file di `backend/uploads/products/` (diabaikan git & `npm run bundle`, folder dijaga `.htaccess` yang hanya mengizinkan jpg/png/webp). Endpoint `POST /products/{id}/image` (multipart, field `image`) dan `DELETE /products/{id}/image`, khusus pemilik; file lama dihapus saat diganti. Foto **diperkecil di browser** (`lib/image.js`, JPEG maks. 800px) agar server tidak butuh GD. `api()` mengirim `FormData` apa adanya. URL foto: `productImageUrl(image)`. Di Apache file dilayani langsung; untuk `php -S` dilayani blok di `index.php`. Tampilkan dengan `<ProductThumb image={p.image} />` (ikon kotak bila kosong/gagal dimuat).
- Tambah Barang juga mengambil foto dari Open Food Facts (`image_front_url`, server gambarnya mengizinkan CORS) lalu mengunggahnya setelah barang disimpan. Foto otomatis ikut dikosongkan saat kode diganti. Scan/Enter selalu mencari ulang (blur tidak). Foto pilihan pengguna atau foto yang sudah tersimpan tidak pernah ditimpa: foto Open Food Facts ditawarkan lewat tombol "Pakai". Di Ubah Barang, barang tanpa foto langsung dicarikan fotonya saat form dibuka (nama tidak diubah, hanya saran bila di-scan). Bila unggah foto gagal, data barang tetap tersimpan (muncul toast).
- Keranjang kasir disimpan di `localStorage` (`pos_cart`); token di `pos_token`.
- **Verifikasi email (OTP)**: `handlers/otp.php` → `POST /auth/email/otp` (kirim; tanpa `force` tidak mengirim ulang bila kode aktif masih ada) dan `POST /auth/email/verify` (set `users.email_verified_at`). Kode 6 digit disimpan sebagai SHA-256 di `email_otps`, berlaku 10 menit, kirim ulang ≥60 detik, maks. 5/jam, 5 kali salah. Frontend: `pages/auth/VerifyEmail.jsx` (`/verifikasi-email`, `?dari=daftar` setelah pendaftaran); status & tautan verifikasi di Pengaturan → Profil. Mengganti email mengosongkan `email_verified_at`.
  - **Wajib untuk pemilik** (`must_verify_email()` di `lib/auth.php`, dikirim sebagai `user.must_verify_email`). `auth_user()` menolak 403 dengan `code: email_belum_terverifikasi` kecuali handler ada di `$preVerifyHandlers` (`index.php`: login, daftar, me, logout, profil, kirim/cek OTP). Frontend: guard `RequireVerified` di `App.jsx` mengarahkan ke `/verifikasi-email`; halaman itu tidak bisa dilewati, hanya "ganti email" atau "Keluar". Kasir tetap opsional.

### Konvensi styling
- Warna utama **biru** lewat token `primary-*` (alias `blue-*`) di `src/index.css`. Pakai `primary-*`, bukan `blue-*` langsung.
- Status: hijau = tersedia, amber = stok tipis, oranye = hampir kedaluwarsa, merah = habis/kedaluwarsa.
- Target sentuh minimal 44px (`size-11`/`h-11`), input 16px (cegah zoom iOS), gunakan `pb-safe`/`env(safe-area-inset-*)` untuk elemen menempel di tepi.
- Jangan gabungkan `hidden` dengan `className` pada `<Button>` (bentrok dengan `inline-flex`); bungkus dengan `<div className="hidden md:block">`.
- Grid kartu pakai `grid-cols-1 ...` agar teks panjang tidak melebarkan kolom.

## Menambah fitur (pola)

1. Endpoint baru: tulis fungsi di `backend/handlers/<fitur>.php`, daftarkan di `$routes` (`backend/index.php`), validasi dengan `Validator`, filter `store_id`, cek peran.
2. Kolom/tabel baru: perbarui `database/schema.sql` + buat file migrasi; sesuaikan `contoh_data.sql` bila perlu.
3. Halaman baru: buat di `frontend/src/pages/`, daftarkan (lazy) di `App.jsx`, pakai `PageHeader`/`PageBody` dan komponen UI yang ada.
4. Verifikasi: `php -l`, `npm run build`, coba di lebar HP dan iPad.
