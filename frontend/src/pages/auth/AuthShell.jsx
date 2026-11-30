import { PackageCheck, ScanBarcode, TrendingUp } from 'lucide-react'

/** Bingkai halaman masuk/daftar: panel promosi muncul di layar lebar. */
export default function AuthShell({ children }) {
  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-primary-600 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <img src="/icon.svg" alt="" className="size-11 rounded-xl ring-2 ring-white/30" />
          <span className="text-xl font-bold">MiniMart</span>
        </div>
        <div className="max-w-md">
          <h2 className="text-4xl leading-tight font-bold">Kasir, stok, dan laporan toko dalam satu aplikasi.</h2>
          <ul className="mt-8 space-y-4 text-primary-50">
            <li className="flex items-center gap-3">
              <ScanBarcode className="size-6 shrink-0" /> Transaksi cepat dengan scan barcode
            </li>
            <li className="flex items-center gap-3">
              <PackageCheck className="size-6 shrink-0" /> Pantau stok menipis & kedaluwarsa
            </li>
            <li className="flex items-center gap-3">
              <TrendingUp className="size-6 shrink-0" /> Lihat penjualan harian dari mana saja
            </li>
          </ul>
        </div>
        <p className="text-sm text-primary-100">Dioptimalkan untuk iPad dan HP.</p>
        <div className="absolute -right-24 -bottom-24 size-96 rounded-full bg-primary-500/40" />
      </aside>
      <div className="flex min-h-dvh flex-col">{children}</div>
    </div>
  )
}
