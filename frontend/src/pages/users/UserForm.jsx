import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { Check, CircleHelp } from 'lucide-react'
import { api } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import PageHeader, { PageBody, StickyFooter, StickyFooterSpacer } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Checkbox, Input, PasswordInput } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { ErrorState, PageLoader } from '../../components/ui/Feedback'

const EMPTY = { full_name: '', phone: '', email: '', username: '', password: '', password_confirmation: '', is_active: true }

export default function UserForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const { data: existing, error: loadError } = useApi(isEdit ? `/users/${id}` : null)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(null)

  useEffect(() => {
    if (existing) {
      setForm({ ...EMPTY, full_name: existing.full_name, phone: existing.phone || '', email: existing.email || '', username: existing.username, is_active: existing.is_active })
    }
  }, [existing])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  /** Cek cepat di sisi aplikasi sebelum menampilkan konfirmasi. */
  function review(e) {
    e.preventDefault()
    const local = {}
    if (form.full_name.trim().length < 3) local.full_name = 'Nama lengkap minimal 3 karakter.'
    if (!form.phone.trim()) local.phone = 'Nomor HP wajib diisi.'
    if (form.username.trim().length < 3) local.username = 'Username minimal 3 karakter.'
    if (!isEdit || form.password) {
      if (form.password.length < 8) local.password = 'Password minimal 8 karakter.'
      if (form.password !== form.password_confirmation) local.password_confirmation = 'Konfirmasi password tidak sama.'
    }
    setErrors(local)
    if (Object.keys(local).length === 0) setConfirmOpen(true)
  }

  async function save() {
    setSaving(true)
    try {
      const body = { ...form, email: form.email || null }
      const user = await api(isEdit ? `/users/${id}` : '/users', { method: isEdit ? 'PUT' : 'POST', body })
      setSaved(user)
    } catch (err) {
      // Data ditolak server (misal username sudah dipakai) → kembali ke form.
      setErrors(err.errors || { full_name: err.message })
    } finally {
      setSaving(false)
      setConfirmOpen(false)
    }
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Ubah Kasir" back="/akun/pengguna" />
        <ErrorState error={loadError} />
      </>
    )
  }
  if (isEdit && !existing) return <PageLoader />
  if (saved) return <SavedView user={saved} isEdit={isEdit} />

  return (
    <>
      <PageHeader title={isEdit ? 'Ubah Kasir' : 'Tambah Kasir'} back showBell={false} />
      <form onSubmit={review} noValidate>
        <PageBody narrow>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input className="md:col-span-2" label="Nama Lengkap" placeholder="Masukkan nama lengkap" value={form.full_name} onChange={set('full_name')} error={errors.full_name} />
            <Input label="Nomor HP" type="tel" placeholder="08xxxxxxxxxx" value={form.phone} onChange={set('phone')} error={errors.phone} />
            <Input label="Email" optional type="email" autoCapitalize="none" placeholder="nama@email.com" value={form.email} onChange={set('email')} error={errors.email} />
            <Input
              className="md:col-span-2"
              label="Username"
              placeholder="Contoh: siti.kasir"
              autoCapitalize="none"
              autoCorrect="off"
              value={form.username}
              onChange={set('username')}
              error={errors.username}
              hint="Dipakai kasir untuk masuk. Huruf, angka, titik, atau garis bawah."
            />
            <PasswordInput
              label={isEdit ? 'Password Baru' : 'Password'}
              optional={isEdit}
              autoComplete="new-password"
              placeholder={isEdit ? 'Kosongkan jika tidak diubah' : 'Masukkan password'}
              value={form.password}
              onChange={set('password')}
              error={errors.password}
              hint="Minimal 8 karakter"
            />
            <PasswordInput
              label="Konfirmasi Password"
              autoComplete="new-password"
              placeholder="Ulangi password"
              value={form.password_confirmation}
              onChange={set('password_confirmation')}
              error={errors.password_confirmation}
            />
            {isEdit && (
              <div className="md:col-span-2">
                <Checkbox checked={form.is_active} onChange={(v) => setForm((f) => ({ ...f, is_active: v }))}>
                  Akun aktif (kasir dapat masuk)
                </Checkbox>
              </div>
            )}
          </div>

          <div className="mt-5 rounded-xl bg-slate-100 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">Hak Akses: Kasir</p>
              <p className="text-xs text-slate-500">Hanya akses operasional</p>
            </div>
            <p className="mt-1 text-xs text-slate-600">Beranda, Kasir, Barang Masuk, Riwayat, Notifikasi. Data barang hanya dapat dilihat.</p>
          </div>
          <StickyFooterSpacer />
        </PageBody>
        <StickyFooter>
          <Button type="submit" block size="lg">
            Simpan
          </Button>
        </StickyFooter>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={save}
        loading={saving}
        icon={CircleHelp}
        title={isEdit ? 'Simpan perubahan akun kasir?' : 'Simpan akun kasir?'}
        message="Pastikan data sudah benar."
        confirmLabel="Simpan"
      >
        <dl className="mt-4 divide-y divide-slate-100 rounded-xl bg-slate-50 px-4 text-sm">
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Nama</dt>
            <dd className="font-semibold">{form.full_name}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Username</dt>
            <dd className="font-semibold">@{form.username.toLowerCase()}</dd>
          </div>
          <div className="flex justify-between py-2.5">
            <dt className="text-slate-500">Peran</dt>
            <dd className="font-semibold">Kasir</dd>
          </div>
        </dl>
      </ConfirmDialog>
    </>
  )
}

function SavedView({ user, isEdit }) {
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 pt-safe text-center">
        <div className="flex size-24 items-center justify-center rounded-full bg-emerald-100 ring-8 ring-emerald-50">
          <Check className="size-12 text-emerald-600" strokeWidth={2.5} />
        </div>
        <h1 className="mt-8 text-2xl font-bold text-slate-900">{isEdit ? 'Akun Kasir Diperbarui' : 'Akun Kasir Berhasil Dibuat'}</h1>
        <p className="mt-2 text-slate-500">
          {user.is_active ? 'Akun sudah aktif dan siap digunakan.' : 'Akun saat ini nonaktif.'}
        </p>
        <dl className="mt-8 w-full max-w-sm divide-y divide-slate-100 rounded-2xl bg-white text-left text-sm ring-1 ring-slate-200">
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Nama</dt>
            <dd className="font-semibold text-slate-900">{user.full_name}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Username</dt>
            <dd className="font-semibold text-slate-900">@{user.username}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Peran</dt>
            <dd className="font-semibold text-slate-900">Kasir</dd>
          </div>
        </dl>
        {!isEdit && (
          <p className="mt-4 max-w-sm rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
            Berikan username dan password kepada kasir. Sarankan kasir mengganti password setelah masuk pertama kali.
          </p>
        )}
      </div>
      <div className="mx-auto w-full max-w-sm px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <Button to="/akun/pengguna" block size="lg">
          Kembali ke Kelola Pengguna
        </Button>
      </div>
    </div>
  )
}
