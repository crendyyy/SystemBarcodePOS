import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronRight, CircleHelp, LogOut, Settings, ShieldCheck, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { ROLE_LABEL } from '../../lib/format'
import PageHeader, { PageBody } from '../../components/layout/PageHeader'
import { Avatar } from '../../components/ui/Controls'
import { ConfirmDialog } from '../../components/ui/Modal'
import { Card } from '../../components/ui/Feedback'

export default function Account() {
  const { user, store, isOwner, logout } = useAuth()
  const navigate = useNavigate()
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  async function doLogout() {
    setLoggingOut(true)
    await logout().catch(() => {})
    navigate('/masuk', { replace: true })
  }

  const menu = [
    { to: '/akun/pengaturan', icon: Settings, label: 'Pengaturan', desc: isOwner ? 'Profil, password, data toko, kategori' : 'Profil & password' },
    isOwner && { to: '/akun/pengguna', icon: Users, label: 'Kelola Pengguna', desc: 'Tambah & atur akun kasir' },
    { to: '/akun/bantuan', icon: CircleHelp, label: 'Bantuan', desc: 'Panduan penggunaan aplikasi' },
  ].filter(Boolean)

  return (
    <>
      <PageHeader title="Akun" />
      <PageBody narrow>
        <div className="flex items-center gap-4 rounded-2xl bg-primary-600 p-5 text-white">
          <Avatar name={user.full_name} size="lg" className="bg-white text-primary-700" />
          <div className="min-w-0">
            <p className="truncate text-xl font-semibold">{user.full_name}</p>
            <p className="text-sm text-primary-100">
              {ROLE_LABEL[user.role]} • @{user.username}
            </p>
            <span className="mt-2 inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium">{store.name}</span>
          </div>
        </div>

        <h2 className="mt-6 mb-2 text-xs font-semibold tracking-widest text-slate-500 uppercase">Pengaturan Akun</h2>
        <Card className="divide-y divide-slate-100">
          {menu.map(({ to, icon: Icon, label, desc }) => (
            <Link key={to} to={to} className="flex items-center gap-4 px-4 py-3.5 hover:bg-slate-50">
              <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{label}</p>
                <p className="truncate text-xs text-slate-500">{desc}</p>
              </div>
              <ChevronRight className="size-5 text-slate-400" />
            </Link>
          ))}
          <button onClick={() => setLogoutOpen(true)} className="flex w-full items-center gap-4 px-4 py-3.5 text-left hover:bg-red-50">
            <span className="flex size-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <LogOut className="size-5" />
            </span>
            <span className="flex-1 font-semibold text-red-600">Keluar</span>
            <ChevronRight className="size-5 text-slate-400" />
          </button>
        </Card>

        <div className="mt-5 flex gap-3 rounded-xl border-l-4 border-primary-600 bg-primary-50 p-4">
          <ShieldCheck className="size-5 shrink-0 text-primary-700" />
          <div>
            <p className="text-sm font-semibold text-slate-900">{isOwner ? 'Akses Pemilik Toko' : 'Akses Kasir'}</p>
            <p className="mt-0.5 text-sm text-slate-600">
              {isOwner
                ? 'Anda memiliki akses penuh untuk mengelola barang, stok, transaksi, dan pengguna.'
                : 'Beranda, Kasir, Barang Masuk, Riwayat, dan Notifikasi. Data barang hanya dapat dilihat.'}
            </p>
          </div>
        </div>
      </PageBody>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={doLogout}
        loading={loggingOut}
        tone="danger"
        icon={LogOut}
        title="Keluar dari akun?"
        message="Anda perlu memasukkan username dan password lagi untuk masuk."
        confirmLabel="Keluar"
      />
    </>
  )
}
