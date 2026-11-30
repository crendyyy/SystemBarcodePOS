import { Check } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import Button from '../../components/ui/Button'

export default function RegisterSuccess() {
  const { user, store } = useAuth()

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 pt-safe text-center">
        <div className="flex size-24 items-center justify-center rounded-full bg-emerald-100 ring-8 ring-emerald-50">
          <Check className="size-12 text-emerald-600" strokeWidth={2.5} />
        </div>
        <h1 className="mt-8 text-2xl font-bold text-slate-900">Pendaftaran Berhasil</h1>
        <p className="mt-2 text-slate-500">Akun dan toko kamu sudah siap digunakan.</p>

        <dl className="mt-8 w-full max-w-sm divide-y divide-slate-100 rounded-2xl bg-white text-left text-sm ring-1 ring-slate-200">
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Toko</dt>
            <dd className="font-semibold text-slate-900">{store?.name}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Pemilik</dt>
            <dd className="font-semibold text-slate-900">{user?.full_name}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Username</dt>
            <dd className="font-semibold text-slate-900">@{user?.username}</dd>
          </div>
        </dl>
        <p className="mt-4 max-w-sm text-xs text-slate-500">
          Langkah selanjutnya: tambahkan barang, lalu buat akun untuk kasir Anda di menu Akun → Kelola Pengguna.
        </p>
      </div>
      <div className="mx-auto w-full max-w-sm px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <Button to="/" block size="lg">
          Masuk ke Beranda
        </Button>
      </div>
    </div>
  )
}
