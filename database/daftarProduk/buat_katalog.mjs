// Ubah daftar barang (TXT: nama + barcode per baris) menjadi ../katalog_produk.sql.
// Jalankan dari folder ini:  node buat_katalog.mjs [file.txt]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const src = process.argv[2] || readdirSync('.').find((f) => f.endsWith('.txt'))
const OUT = '../katalog_produk.sql'
const CHUNK = 1000

/** Digit cek GTIN (EAN-8/UPC-A/EAN-13/GTIN-14). Scanner menolak kode dengan digit cek salah. */
function validCheckDigit(code) {
  const digits = [...code].map(Number)
  const check = digits.pop()
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check
}

function cleanName(raw) {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/[’′]/g, "'")
    .replace(/″/g, '"')
    .replace(/×/g, 'x')
    .replace(/–/g, '-')
    .replace(/[\u0000-\u001f\u007f�]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150)
}

// Nama terbaik untuk barcode yang muncul berkali-kali: ada ukuran (angka), lalu yang terpanjang.
const score = (name) => (/\d/.test(name) ? 1000 : 0) + name.length

const catalog = new Map()
const stat = { baris: 0, dipakai: 0, kodeTidakValid: 0, duplikat: 0 }

for (const line of readFileSync(src, 'utf8').split(/\r?\n/).slice(1)) {
  const m = line.trimEnd().match(/^(.*?)(\d+)$/)
  if (!m || !m[1].trim()) continue
  stat.baris++
  let [, name, code] = m
  // Nama & barcode menempel tanpa spasi, misal "...HONEY8994037700830".
  if (code.length > 14 && !/\s$/.test(name)) {
    name += code.slice(0, -13)
    code = code.slice(-13)
  }
  // Nol di depan hilang (data pernah dibuka di Excel) -> pulihkan ke UPC-A 12 digit.
  if (code.length >= 9 && code.length <= 11) code = code.padStart(12, '0')
  if (![8, 12, 13, 14].includes(code.length) || !validCheckDigit(code)) {
    stat.kodeTidakValid++
    continue
  }
  name = cleanName(name)
  if (!name) continue
  const prev = catalog.get(code)
  if (prev) stat.duplikat++
  if (!prev || score(name) > score(prev)) catalog.set(code, name)
}

const esc = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`
const rows = [...catalog].sort(([a], [b]) => a.localeCompare(b))
stat.dipakai = rows.length

let sql = `-- =====================================================================
-- MiniMart POS - Katalog nama barang berdasarkan barcode
-- ---------------------------------------------------------------------
-- Dipakai untuk mengisi nama otomatis saat Tambah Barang (bersama untuk
-- semua toko, bukan data stok). ${rows.length} barcode.
-- Sumber: database/daftarProduk/${src}
-- Dibuat oleh database/daftarProduk/buat_katalog.mjs - jangan diedit manual.
-- Aman dijalankan ulang: isi tabel diganti seluruhnya.
-- =====================================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS product_catalog (
  barcode  VARCHAR(14)  NOT NULL,
  name     VARCHAR(150) NOT NULL,
  PRIMARY KEY (barcode)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

TRUNCATE TABLE product_catalog;
`
for (let i = 0; i < rows.length; i += CHUNK) {
  const values = rows.slice(i, i + CHUNK).map(([c, n]) => `(${esc(c)},${esc(n)})`)
  sql += `\nINSERT INTO product_catalog (barcode, name) VALUES\n${values.join(',\n')};\n`
}
writeFileSync(OUT, sql)
console.log(stat, '->', OUT)
