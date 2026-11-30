import { ChevronDown } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import PageHeader, { PageBody } from '../../components/layout/PageHeader'
import { Card } from '../../components/ui/Feedback'

const FAQ = [
  {
    q: 'Bagaimana cara melakukan transaksi?',
    a: 'Buka menu Kasir, lalu tekan "Scan Barcode" atau ketik nama/kode barang di kolom cari. Atur jumlah dengan tombol + / −, lalu tekan "Selesaikan Transaksi". Pilih metode bayar, masukkan uang diterima, dan struk akan muncul otomatis.',
  },
  {
    q: 'Kamera tidak mau terbuka saat scan barcode',
    a: 'Kamera hanya bisa dipakai jika situs dibuka melalui HTTPS. Pastikan juga browser sudah diberi izin kamera. Jika kamera tetap tidak bisa, gunakan pilihan "Ketik kode manual" di layar scan.',
  },
  {
    q: 'Bisakah memakai alat scanner barcode USB / Bluetooth?',
    a: 'Bisa. Di halaman Kasir atau Barang Masuk, sentuh kolom cari lalu scan barang. Barang akan otomatis masuk ke keranjang ketika scanner mengirim tombol Enter.',
  },
  {
    q: 'Bagaimana menambah stok barang?',
    a: 'Buka menu Barang Masuk (dari Beranda, Data Barang, atau Detail Barang). Pilih barang, isi jumlah, tanggal kedaluwarsa (bila ada), dan supplier, lalu simpan.',
  },
  {
    q: 'Stok di aplikasi tidak sama dengan stok di rak',
    a: 'Pemilik toko dapat membuka Detail Barang lalu tekan "Sesuaikan" di baris Stok Saat Ini. Isi jumlah sebenarnya beserta alasannya (misal rusak atau hilang). Penyesuaian tercatat di riwayat stok.',
  },
  {
    q: 'Kapan barang dianggap stok menipis atau hampir kedaluwarsa?',
    a: 'Stok menipis jika jumlahnya sama atau di bawah "Batas Minimum" barang tersebut. Hampir kedaluwarsa jika tanggal kedaluwarsanya kurang dari jumlah hari yang diatur di Pengaturan → Data Toko (bawaan 30 hari).',
  },
  {
    q: 'Bagaimana mencetak atau mengirim struk?',
    a: 'Di halaman struk, tekan "Bagikan" untuk mengirim ke WhatsApp/aplikasi lain, atau "Cetak / PDF" untuk mencetak ke printer atau menyimpannya sebagai PDF. Struk lama bisa dibuka lagi dari menu Riwayat.',
  },
  {
    q: 'Saya lupa password',
    a: 'Kasir: minta pemilik toko mengganti password Anda melalui Kelola Pengguna. Pemilik: fitur pemulihan lewat email akan segera tersedia.',
  },
  {
    q: 'Bisakah aplikasi dipasang di layar utama iPad/HP?',
    a: 'Bisa. Di Safari tekan tombol Bagikan → "Tambah ke Layar Utama". Di Chrome Android buka menu ⋮ → "Tambahkan ke layar utama".',
  },
]

export default function Help() {
  const { isOwner } = useAuth()
  return (
    <>
      <PageHeader title="Bantuan" back="/akun" />
      <PageBody narrow>
        <p className="text-sm text-slate-500">Pertanyaan yang sering diajukan</p>
        <Card className="mt-3 divide-y divide-slate-100">
          {FAQ.map((item) => (
            <details key={item.q} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-4 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{item.q}</span>
                <ChevronDown className="size-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-4 pb-4 text-sm leading-relaxed text-slate-600">{item.a}</p>
            </details>
          ))}
        </Card>
        {!isOwner && (
          <p className="mt-5 rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
            Butuh bantuan lain? Hubungi pemilik toko Anda.
          </p>
        )}
      </PageBody>
    </>
  )
}
