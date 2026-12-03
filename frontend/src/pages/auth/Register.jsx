import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'
import Button from '../../components/ui/Button'
import { Checkbox, Input, PasswordInput, Textarea } from '../../components/ui/Field'
import Modal from '../../components/ui/Modal'
import AuthShell from './AuthShell'

const CITIES = [
  'Jakarta', 'Surabaya', 'Bandung', 'Medan', 'Semarang', 'Makassar', 'Palembang', 'Batam', 'Tangerang', 'Depok',
  'Bekasi', 'Bogor', 'Yogyakarta', 'Malang', 'Denpasar', 'Pekanbaru', 'Padang', 'Bandar Lampung', 'Balikpapan',
  'Samarinda', 'Pontianak', 'Banjarmasin', 'Manado', 'Jambi', 'Solo', 'Cirebon', 'Tanjungpinang', 'Mataram', 'Kupang',
  'Jayapura', 'Ambon',
]

const STEPS = { 1: 'Data Pemilik', 2: 'Data Toko' }

export default function Register() {
  const navigate = useNavigate()
  const { applySession } = useAuth()
  const [step, setStep] = useState(1)
  const [owner, setOwner] = useState({
    full_name: '',
    email: '',
    phone: '',
    username: '',
    password: '',
    password_confirmation: '',
  })
  const [store, setStore] = useState({ name: '', address: '', city: '', phone: '', agree_terms: false })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)

  const setO = (key) => (e) => setOwner((o) => ({ ...o, [key]: e.target.value }))
  const setS = (key) => (e) => setStore((s) => ({ ...s, [key]: e.target.value }))

  async function submitOwner(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      await api('/auth/register/check', { method: 'POST', body: owner })
      setErrors({})
      setStep(2)
      window.scrollTo(0, 0)
    } catch (err) {
      setErrors(err.errors || {})
      if (!err.errors || !Object.keys(err.errors).length) setMessage(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function submitStore(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const session = await api('/auth/register', { method: 'POST', body: { owner, store } })
      applySession(session)
      // Lanjut verifikasi email (kode OTP dikirim saat halaman verifikasi dibuka).
      navigate('/verifikasi-email?dari=daftar', { replace: true })
    } catch (err) {
      setErrors(err.errors || {})
      // Data pemilik ditolak (misal username baru saja dipakai orang lain) → kembali ke langkah 1.
      if (['full_name', 'email', 'username', 'password'].some((k) => err.errors?.[k])) setStep(1)
      if (!err.errors || !Object.keys(err.errors).length) setMessage(err.message)
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white pt-safe">
        <div className="mx-auto flex h-16 max-w-lg items-center gap-2 px-4">
          {step === 1 ? (
            <Link to="/masuk" aria-label="Kembali" className="-ml-2 flex size-11 items-center justify-center rounded-full hover:bg-slate-100">
              <ArrowLeft className="size-6" />
            </Link>
          ) : (
            <button
              onClick={() => setStep(1)}
              aria-label="Kembali"
              className="-ml-2 flex size-11 items-center justify-center rounded-full hover:bg-slate-100"
            >
              <ArrowLeft className="size-6" />
            </button>
          )}
          <h1 className="text-xl font-semibold">{step === 1 ? 'Daftar Akun' : 'Data Toko'}</h1>
        </div>
      </header>

      <div className="flex-1 bg-slate-50 px-4 py-5">
        <div className="mx-auto max-w-lg">
          <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-900">Langkah {step} dari 2</span>
              <span className="text-slate-500">{STEPS[step]}</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-primary-600 transition-all" style={{ width: `${step * 50}%` }} />
            </div>
          </div>

          {message && (
            <div role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {message}
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={submitOwner} noValidate className="mt-6">
              <h2 className="text-xl font-semibold text-slate-900">Data Pemilik</h2>
              <p className="mt-1 text-sm text-slate-500">Masukkan data diri untuk membuat akun pemilik toko.</p>
              <div className="mt-5 space-y-4">
                <Input label="Nama Lengkap" placeholder="Masukkan nama lengkap" autoComplete="name" value={owner.full_name} onChange={setO('full_name')} error={errors.full_name} />
                <Input label="Email" type="email" placeholder="nama@email.com" autoComplete="email" autoCapitalize="none" value={owner.email} onChange={setO('email')} error={errors.email} hint="Dipakai untuk verifikasi & pemulihan akun." />
                <Input label="Nomor HP" type="tel" inputMode="tel" placeholder="08xxxxxxxxxx" autoComplete="tel" value={owner.phone} onChange={setO('phone')} error={errors.phone} />
                <Input label="Username" placeholder="Buat username" autoComplete="username" autoCapitalize="none" autoCorrect="off" value={owner.username} onChange={setO('username')} error={errors.username} hint="Huruf, angka, titik, atau garis bawah." />
                <PasswordInput label="Password" placeholder="Masukkan password" autoComplete="new-password" value={owner.password} onChange={setO('password')} error={errors.password} hint="Minimal 8 karakter" />
                <PasswordInput label="Konfirmasi Password" placeholder="Ulangi password" autoComplete="new-password" value={owner.password_confirmation} onChange={setO('password_confirmation')} error={errors.password_confirmation} />
              </div>
              <Button type="submit" block size="lg" loading={loading} className="mt-8">
                Lanjut
              </Button>
              <p className="mt-6 pb-safe text-center text-sm text-slate-600">
                Sudah punya akun?{' '}
                <Link to="/masuk" className="font-semibold text-primary-700 hover:underline">
                  Masuk
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={submitStore} noValidate className="mt-6 pb-safe">
              <h2 className="text-xl font-semibold text-slate-900">Lengkapi Data Toko</h2>
              <p className="mt-1 text-sm text-slate-500">Informasi ini akan tampil sebagai identitas toko di struk.</p>
              <div className="mt-5 space-y-4">
                <Input label="Nama Toko" placeholder="Masukkan nama toko" value={store.name} onChange={setS('name')} error={errors.name} />
                <Textarea label="Alamat Toko" placeholder="Masukkan alamat lengkap toko" value={store.address} onChange={setS('address')} error={errors.address} />
                <Input label="Kota" placeholder="Pilih atau ketik kota" list="city-list" value={store.city} onChange={setS('city')} error={errors.city} />
                <datalist id="city-list">
                  {CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <Input label="Nomor Telepon Toko" optional type="tel" inputMode="tel" placeholder="Masukkan nomor telepon" value={store.phone} onChange={setS('phone')} error={errors.phone} />
                <Checkbox
                  checked={store.agree_terms}
                  onChange={(v) => setStore((s) => ({ ...s, agree_terms: v }))}
                  error={errors.agree_terms}
                >
                  Saya menyetujui{' '}
                  <button type="button" onClick={() => setTermsOpen(true)} className="font-semibold text-primary-700 underline">
                    Syarat & Ketentuan
                  </button>
                </Checkbox>
              </div>
              <Button type="submit" block size="lg" loading={loading} className="mt-8">
                Daftar
              </Button>
            </form>
          )}
        </div>
      </div>

      <Modal open={termsOpen} onClose={() => setTermsOpen(false)} title="Syarat & Ketentuan">
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600">
          <li>Akun pemilik bertanggung jawab atas seluruh data toko, barang, transaksi, dan akun kasir.</li>
          <li>Jaga kerahasiaan username dan password. Jangan bagikan akun pemilik kepada kasir.</li>
          <li>Data transaksi yang sudah tersimpan tidak dapat dihapus untuk menjaga keakuratan laporan.</li>
          <li>Pastikan data barang, harga, dan stok yang dimasukkan sudah benar.</li>
          <li>Layanan dapat diperbarui sewaktu-waktu untuk peningkatan fitur dan keamanan.</li>
        </ol>
        <Button
          block
          className="mt-6"
          onClick={() => {
            setStore((s) => ({ ...s, agree_terms: true }))
            setTermsOpen(false)
          }}
        >
          Saya Setuju
        </Button>
      </Modal>
    </AuthShell>
  )
}
