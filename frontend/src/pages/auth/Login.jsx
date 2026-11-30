import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import Button from '../../components/ui/Button'
import { Input, PasswordInput } from '../../components/ui/Field'
import AuthShell from './AuthShell'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ username: '', password: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    const local = {}
    if (!form.username.trim()) local.username = 'Username wajib diisi.'
    if (!form.password) local.password = 'Password wajib diisi.'
    setErrors(local)
    setMessage('')
    if (Object.keys(local).length) return

    setLoading(true)
    try {
      await login(form.username.trim(), form.password)
      navigate(location.state?.from || '/', { replace: true })
    } catch (err) {
      setMessage(err.message)
      setLoading(false)
    }
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  return (
    <AuthShell>
      <div className="flex flex-1 flex-col justify-center px-6 py-10 pt-safe sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-10 text-center">
            <img src="/icon.svg" alt="" className="mx-auto mb-4 size-16 rounded-2xl shadow-md" />
            <h1 className="text-3xl font-bold text-slate-900">MiniMart</h1>
            <p className="mt-1 text-sm text-slate-500">Kelola toko dengan mudah dari genggaman</p>
          </div>

          <p className="text-xs font-semibold tracking-widest text-slate-500 uppercase">Selamat datang</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">Masuk ke akun Anda</h2>
          <p className="mt-1 text-sm text-slate-500">Gunakan akun yang telah terdaftar.</p>

          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {message && (
              <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {message}
              </div>
            )}
            <Input
              label="Username"
              placeholder="Masukkan username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              value={form.username}
              onChange={set('username')}
              error={errors.username}
            />
            <PasswordInput
              label="Password"
              placeholder="Masukkan password"
              value={form.password}
              onChange={set('password')}
              error={errors.password}
            />
            <Button type="submit" block size="lg" loading={loading} className="mt-2">
              Masuk
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-600">
            Belum punya akun?{' '}
            <Link to="/daftar" className="font-semibold text-primary-700 hover:underline">
              Daftar toko baru
            </Link>
          </p>
          <p className="mt-2 text-center text-xs text-slate-400">Kasir: minta akun ke pemilik toko.</p>
        </div>
      </div>
    </AuthShell>
  )
}
