import { useState } from 'react'
import { Link } from 'react-router'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useNotifications } from '../../context/NotificationContext'
import PageHeader, { PageBody } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Input, PasswordInput, Textarea } from '../../components/ui/Field'
import { Card } from '../../components/ui/Feedback'
import Modal, { ConfirmDialog } from '../../components/ui/Modal'

/** Hook kecil untuk form: nilai, error, status simpan. */
function useForm(initial) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const bind = (key) => ({
    value: values[key] ?? '',
    onChange: (e) => setValues((v) => ({ ...v, [key]: e.target.value })),
    error: errors[key],
  })
  async function submit(fn) {
    setSaving(true)
    setErrors({})
    try {
      await fn(values)
    } catch (err) {
      setErrors(err.errors || {})
      throw err
    } finally {
      setSaving(false)
    }
  }
  return { values, setValues, bind, submit, saving }
}

function Section({ title, description, children }) {
  return (
    <Card className="p-4 md:p-6">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  )
}

export default function Settings() {
  const { isOwner } = useAuth()
  return (
    <>
      <PageHeader title="Pengaturan" back="/akun" />
      <PageBody narrow className="space-y-5">
        <ProfileSection />
        <PasswordSection />
        {isOwner && <StoreSection />}
        {isOwner && <CategorySection />}
      </PageBody>
    </>
  )
}

function ProfileSection() {
  const { user, isOwner, applySession } = useAuth()
  const toast = useToast()
  const form = useForm({ full_name: user.full_name, email: user.email || '', phone: user.phone || '' })

  function save(e) {
    e.preventDefault()
    form
      .submit(async (values) => {
        const session = await api('/auth/profile', { method: 'PUT', body: values })
        applySession(session)
        // Pemilik yang mengganti email otomatis diarahkan ke halaman verifikasi (lihat App.jsx).
        if (session.user.must_verify_email) toast.info('Email diganti. Masukkan kode verifikasi yang dikirim ke email baru.')
        else toast.success('Profil diperbarui.')
      })
      .catch((err) => toast.error(err.message))
  }

  // Status verifikasi hanya relevan untuk email yang sudah tersimpan.
  const savedEmail = user.email && form.values.email === user.email
  const emailHint = !savedEmail ? null : user.email_verified ? (
    <span className="font-medium text-emerald-700">Email sudah terverifikasi.</span>
  ) : (
    <>
      Email belum diverifikasi.{' '}
      <Link to="/verifikasi-email" className="font-semibold text-primary-700 hover:underline">
        Verifikasi sekarang
      </Link>
    </>
  )

  return (
    <Section title="Profil Saya" description={`Username: @${user.username} (tidak dapat diubah)`}>
      <form onSubmit={save} className="grid grid-cols-1 gap-4 md:grid-cols-2" noValidate>
        <Input className="md:col-span-2" label="Nama Lengkap" {...form.bind('full_name')} />
        <Input
          label="Email"
          optional={!isOwner}
          type="email"
          autoCapitalize="none"
          hint={emailHint}
          {...form.bind('email')}
        />
        <Input label="Nomor HP" optional type="tel" {...form.bind('phone')} />
        <div className="md:col-span-2">
          <Button type="submit" loading={form.saving}>
            Simpan Profil
          </Button>
        </div>
      </form>
    </Section>
  )
}

function PasswordSection() {
  const toast = useToast()
  const empty = { current_password: '', password: '', password_confirmation: '' }
  const form = useForm(empty)

  function save(e) {
    e.preventDefault()
    form
      .submit(async (values) => {
        await api('/auth/password', { method: 'PUT', body: values })
        form.setValues(empty)
        toast.success('Password diganti. Sesi di perangkat lain telah dikeluarkan.')
      })
      .catch((err) => toast.error(err.message))
  }

  return (
    <Section title="Ubah Password">
      <form onSubmit={save} className="grid grid-cols-1 gap-4 md:grid-cols-2" noValidate>
        <PasswordInput className="md:col-span-2" label="Password Saat Ini" {...form.bind('current_password')} />
        <PasswordInput label="Password Baru" autoComplete="new-password" hint="Minimal 8 karakter" {...form.bind('password')} />
        <PasswordInput label="Konfirmasi Password Baru" autoComplete="new-password" {...form.bind('password_confirmation')} />
        <div className="md:col-span-2">
          <Button type="submit" loading={form.saving}>
            Ganti Password
          </Button>
        </div>
      </form>
    </Section>
  )
}

function StoreSection() {
  const { store, setStore } = useAuth()
  const toast = useToast()
  const { refresh } = useNotifications()
  const form = useForm({
    name: store.name,
    tagline: store.tagline || '',
    address: store.address,
    city: store.city,
    phone: store.phone || '',
    expiry_warning_days: String(store.expiry_warning_days),
  })

  function save(e) {
    e.preventDefault()
    form
      .submit(async (values) => {
        setStore(await api('/store', { method: 'PUT', body: values }))
        refresh()
        toast.success('Data toko diperbarui.')
      })
      .catch((err) => toast.error(err.message))
  }

  return (
    <Section title="Data Toko" description="Tampil di struk belanja.">
      <form onSubmit={save} className="grid grid-cols-1 gap-4 md:grid-cols-2" noValidate>
        <Input label="Nama Toko" {...form.bind('name')} />
        <Input label="Slogan" optional placeholder="Mudah, dekat, lengkap" {...form.bind('tagline')} />
        <Textarea className="md:col-span-2" label="Alamat" rows={2} {...form.bind('address')} />
        <Input label="Kota" {...form.bind('city')} />
        <Input label="Telepon Toko" optional type="tel" {...form.bind('phone')} />
        <Input
          className="md:col-span-2"
          label="Peringatan Kedaluwarsa (hari)"
          inputMode="numeric"
          hint="Barang ditandai 'hampir kedaluwarsa' jika sisa harinya kurang dari atau sama dengan angka ini."
          {...form.bind('expiry_warning_days')}
        />
        <div className="md:col-span-2">
          <Button type="submit" loading={form.saving}>
            Simpan Data Toko
          </Button>
        </div>
      </form>
    </Section>
  )
}

function CategorySection() {
  const toast = useToast()
  const { data: categories, reload } = useApi('/categories')
  const [editing, setEditing] = useState(null) // {id?, name}
  const [deleting, setDeleting] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api(editing.id ? `/categories/${editing.id}` : '/categories', {
        method: editing.id ? 'PUT' : 'POST',
        body: { name: editing.name },
      })
      toast.success('Kategori disimpan.')
      setEditing(null)
      reload()
    } catch (err) {
      setError(err.errors?.name || err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await api(`/categories/${deleting.id}`, { method: 'DELETE' })
      toast.success('Kategori dihapus.')
      setDeleting(null)
      reload()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section title="Kategori Barang">
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {categories?.map((c) => (
          <li key={c.id} className="flex items-center gap-2 py-1.5 pr-1.5 pl-4">
            <div className="flex-1">
              <p className="font-medium text-slate-900">{c.name}</p>
              <p className="text-xs text-slate-500">{c.product_count} barang</p>
            </div>
            <button
              onClick={() => (setError(''), setEditing({ id: c.id, name: c.name }))}
              aria-label={`Ubah ${c.name}`}
              className="flex size-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <Pencil className="size-4" />
            </button>
            <button
              onClick={() => setDeleting(c)}
              aria-label={`Hapus ${c.name}`}
              className="flex size-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <Button variant="soft" icon={Plus} className="mt-3" onClick={() => (setError(''), setEditing({ name: '' }))}>
        Tambah Kategori
      </Button>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Ubah Kategori' : 'Kategori Baru'} size="sm">
        <form onSubmit={save} className="space-y-4">
          <Input
            label="Nama Kategori"
            autoFocus
            value={editing?.name || ''}
            onChange={(e) => setEditing((c) => ({ ...c, name: e.target.value }))}
            error={error}
          />
          <Button type="submit" block loading={busy}>
            Simpan
          </Button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={busy}
        tone="danger"
        icon={Trash2}
        title={`Hapus kategori ${deleting?.name}?`}
        message={deleting?.product_count ? `${deleting.product_count} barang di kategori ini akan menjadi "Tanpa kategori".` : undefined}
        confirmLabel="Hapus"
      />
    </Section>
  )
}
