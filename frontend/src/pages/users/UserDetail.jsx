import { useState } from 'react'
import { useParams } from 'react-router'
import { Pencil, Power } from 'lucide-react'
import { api } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { formatDateTime, number, rupiah } from '../../lib/format'
import { useToast } from '../../context/ToastContext'
import PageHeader, { PageBody, StickyFooter, StickyFooterSpacer } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Avatar } from '../../components/ui/Controls'
import { Badge, Card, ErrorState, PageLoader } from '../../components/ui/Feedback'
import { ConfirmDialog } from '../../components/ui/Modal'

export default function UserDetail() {
  const { id } = useParams()
  const toast = useToast()
  const { data: u, setData, error, loading, reload } = useApi(`/users/${id}`)
  const [toggleOpen, setToggleOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  if (error) {
    return (
      <>
        <PageHeader title="Profil Kasir" back="/akun/pengguna" />
        <ErrorState error={error} onRetry={reload} />
      </>
    )
  }
  if (loading && !u) return <PageLoader />

  async function toggleActive() {
    setBusy(true)
    try {
      const updated = await api(`/users/${id}`, {
        method: 'PUT',
        body: { full_name: u.full_name, phone: u.phone, email: u.email, username: u.username, is_active: !u.is_active },
      })
      setData(updated)
      toast.success(updated.is_active ? 'Akun diaktifkan kembali.' : 'Akun dinonaktifkan dan dikeluarkan dari semua perangkat.')
      setToggleOpen(false)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Profil Kasir" back="/akun/pengguna" showBell={false} />
      <PageBody narrow>
        <div className="flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-slate-200">
          <Avatar name={u.full_name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-xl font-semibold text-slate-900">{u.full_name}</p>
            <p className="text-sm text-slate-500">@{u.username}</p>
            <div className="mt-2">{u.is_active ? <Badge tone="green">Aktif</Badge> : <Badge tone="slate">Nonaktif</Badge>}</div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <Stat label="Transaksi hari ini" value={number(u.stats_30d.transactions_today)} />
          <Stat label="Transaksi 30 hari" value={number(u.stats_30d.transactions)} />
          <Stat label="Penjualan 30 hari" value={rupiah(u.stats_30d.revenue)} />
        </div>

        <Card className="mt-4 p-4">
          <h2 className="font-semibold text-slate-900">Informasi Akun</h2>
          <dl className="mt-2 divide-y divide-slate-100 text-sm">
            <Row label="Peran" value="Kasir" />
            <Row label="Nomor HP" value={u.phone || '-'} />
            <Row label="Email" value={u.email || '-'} />
            <Row label="Terakhir masuk" value={u.last_login_at ? formatDateTime(u.last_login_at) : 'Belum pernah'} />
            <Row label="Dibuat" value={formatDateTime(u.created_at)} />
          </dl>
        </Card>
        <StickyFooterSpacer />
      </PageBody>

      <StickyFooter>
        <div className="grid grid-cols-2 gap-3">
          <Button variant={u.is_active ? 'danger-outline' : 'secondary'} icon={Power} onClick={() => setToggleOpen(true)}>
            {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
          </Button>
          <Button icon={Pencil} to={`/akun/pengguna/${id}/ubah`}>
            Ubah Data
          </Button>
        </div>
      </StickyFooter>

      <ConfirmDialog
        open={toggleOpen}
        onClose={() => setToggleOpen(false)}
        onConfirm={toggleActive}
        loading={busy}
        tone={u.is_active ? 'danger' : 'primary'}
        icon={Power}
        title={u.is_active ? `Nonaktifkan ${u.full_name}?` : `Aktifkan ${u.full_name}?`}
        message={
          u.is_active
            ? 'Kasir tidak bisa masuk lagi sampai diaktifkan kembali. Riwayat transaksinya tetap tersimpan.'
            : 'Kasir dapat masuk kembali menggunakan username dan password lamanya.'
        }
        confirmLabel={u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
      />
    </>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 truncate font-bold text-slate-900">{value}</p>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-semibold text-slate-900">{value}</dd>
    </div>
  )
}
