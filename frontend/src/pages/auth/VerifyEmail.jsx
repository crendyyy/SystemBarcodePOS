import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, Mail } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import Button from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'
import { Spinner } from '../../components/ui/Feedback'

const LENGTH = 6

/** Kotak-kotak input kode OTP (bisa ketik, hapus, dan tempel sekaligus). */
function OtpInput({ value, onChange, error, disabled }) {
  const refs = useRef([])
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] || '')

  function setAt(index, char) {
    const next = digits.slice()
    next[index] = char
    onChange(next.join('').slice(0, LENGTH))
  }

  function handleChange(index, e) {
    const raw = e.target.value.replace(/\D/g, '')
    if (!raw) return setAt(index, '')
    if (raw.length > 1) {
      // Tempel / isi otomatis dari SMS-email: sebar ke kotak berikutnya.
      const merged = (value.slice(0, index) + raw).slice(0, LENGTH)
      onChange(merged)
      refs.current[Math.min(merged.length, LENGTH - 1)]?.focus()
      return
    }
    setAt(index, raw)
    if (index < LENGTH - 1) refs.current[index + 1]?.focus()
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      e.preventDefault()
      setAt(index - 1, '')
      refs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus()
    else if (e.key === 'ArrowRight' && index < LENGTH - 1) refs.current[index + 1]?.focus()
  }

  return (
    <div className="flex justify-center gap-2" role="group" aria-label="Kode verifikasi">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          maxLength={i === 0 ? LENGTH : 1}
          value={d}
          disabled={disabled}
          onChange={(e) => handleChange(i, e)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onFocus={(e) => e.target.select()}
          className={`h-14 w-12 rounded-xl border bg-white text-center text-2xl font-bold text-slate-900 transition-colors focus:ring-4 focus:outline-none disabled:bg-slate-100 ${
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
              : d
                ? 'border-primary-300 focus:border-primary-500 focus:ring-primary-100'
                : 'border-slate-300 focus:border-primary-500 focus:ring-primary-100'
          }`}
        />
      ))}
    </div>
  )
}

export default function VerifyEmail() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const fromRegister = params.get('dari') === 'daftar'
  const { user, applySession, logout } = useAuth()
  const toast = useToast()
  // Pemilik wajib verifikasi: tidak bisa dilewati, hanya bisa ganti email atau keluar.
  const required = Boolean(user?.must_verify_email)
  // Tujuan setelah selesai, ditentukan saat halaman dibuka (status `required` berubah setelah verifikasi).
  const returnTo = useRef(
    fromRegister ? '/daftar/berhasil' : location.state?.from || (required ? '/' : '/akun/pengaturan'),
  ).current

  const [info, setInfo] = useState(null) // { email, resend_in, code_length }
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [sendError, setSendError] = useState('')
  const [sending, setSending] = useState(true)
  const [verifying, setVerifying] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [editingEmail, setEditingEmail] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [emailError, setEmailError] = useState('')
  const [savingEmail, setSavingEmail] = useState(false)

  const done = useCallback(() => {
    navigate(returnTo, { replace: true })
  }, [navigate, returnTo])

  const send = useCallback(async (force) => {
    setSending(true)
    setSendError('')
    try {
      const res = await api('/auth/email/otp', { method: 'POST', body: { force } })
      if (res.email_verified) return done()
      setInfo(res)
      setCountdown(res.resend_in)
      if (force && res.sent) {
        setCode('')
        setError('')
        toast.success('Kode baru sudah dikirim.')
      }
    } catch (err) {
      setSendError(err.message)
    } finally {
      setSending(false)
    }
  }, [done, toast])

  useEffect(() => {
    if (user?.email_verified) done()
    else send(false)
    // Hanya saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (countdown <= 0) return
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [countdown])

  async function verify(value = code) {
    if (value.length !== LENGTH || verifying) return
    setVerifying(true)
    setError('')
    try {
      applySession(await api('/auth/email/verify', { method: 'POST', body: { code: value } }))
      toast.success('Email berhasil diverifikasi.')
      done()
    } catch (err) {
      setError(err.errors?.code || err.message)
      setVerifying(false)
    }
  }

  // Salah ketik email saat mendaftar: ganti alamatnya, lalu kirim kode ke email baru.
  async function saveEmail(e) {
    e.preventDefault()
    setSavingEmail(true)
    setEmailError('')
    try {
      applySession(
        await api('/auth/profile', {
          method: 'PUT',
          body: { full_name: user.full_name, email: newEmail.trim(), phone: user.phone || '' },
        }),
      )
      setEditingEmail(false)
      setCode('')
      setError('')
      setInfo(null)
      send(false)
    } catch (err) {
      setEmailError(err.errors?.email || err.message)
    } finally {
      setSavingEmail(false)
    }
  }

  async function signOut() {
    await logout()
    navigate('/masuk', { replace: true })
  }

  function changeCode(value) {
    setCode(value)
    setError('')
    if (value.length === LENGTH) verify(value)
  }

  const mm = String(Math.floor(countdown / 60)).padStart(2, '0')
  const ss = String(countdown % 60).padStart(2, '0')

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white pt-safe">
        <div className="mx-auto flex h-16 max-w-lg items-center gap-2 px-4">
          {!required && (
            <button
              onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : done())}
              aria-label="Kembali"
              className="-ml-2 flex size-11 items-center justify-center rounded-full hover:bg-slate-100"
            >
              <ArrowLeft className="size-6" />
            </button>
          )}
          <h1 className="text-xl font-semibold">Verifikasi Akun</h1>
        </div>
      </header>

      <div className="flex flex-1 flex-col items-center px-6 py-10 text-center">
        <div className="flex size-18 items-center justify-center rounded-full bg-primary-50 ring-8 ring-primary-100">
          <Mail className="size-8 text-primary-600" />
        </div>
        <h2 className="mt-8 text-xl font-semibold text-slate-900">Masukkan Kode Verifikasi</h2>
        <p className="mt-2 max-w-sm text-sm text-slate-500">
          Masukkan {LENGTH} digit kode yang kami kirim ke email{' '}
          <span className="font-semibold text-slate-900">{info?.email || user?.email}</span>
        </p>

        <div className="mt-7 w-full max-w-sm">
          {sending && !info ? (
            <div className="flex items-center justify-center gap-2 py-4 text-sm text-slate-500">
              <Spinner className="size-5" /> Mengirim kode…
            </div>
          ) : (
            <OtpInput value={code} onChange={changeCode} error={error} disabled={verifying || !info} />
          )}
          {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
          {sendError && (
            <div role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              {sendError}
            </div>
          )}
        </div>

        <div className="mt-6 space-y-1 text-sm">
          <p className="text-slate-500">Tidak menerima email? Cek folder spam.</p>
          {countdown > 0 ? (
            <p className="font-semibold text-slate-400">
              Kirim ulang kode dalam {mm}:{ss}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => send(true)}
              disabled={sending}
              className="font-semibold text-primary-700 hover:underline disabled:text-slate-400"
            >
              {sending ? 'Mengirim…' : 'Kirim ulang kode'}
            </button>
          )}
        </div>

        {editingEmail ? (
          <form onSubmit={saveEmail} className="mt-6 w-full max-w-sm space-y-3 text-left" noValidate>
            <Input
              label="Email baru"
              type="email"
              autoCapitalize="none"
              autoComplete="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              error={emailError}
              autoFocus
            />
            <div className="flex gap-2">
              <Button type="button" variant="secondary" block onClick={() => setEditingEmail(false)}>
                Batal
              </Button>
              <Button type="submit" block loading={savingEmail}>
                Simpan &amp; Kirim Kode
              </Button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setNewEmail(user?.email || '')
              setEmailError('')
              setEditingEmail(true)
            }}
            className="mt-6 text-sm font-semibold text-primary-700 hover:underline"
          >
            Salah email? Ganti alamat email
          </button>
        )}

        {required ? (
          <button type="button" onClick={signOut} className="mt-4 min-h-11 text-sm text-slate-500 underline-offset-2 hover:underline">
            Keluar
          </button>
        ) : (
          <button type="button" onClick={done} className="mt-4 min-h-11 text-sm text-slate-500 underline-offset-2 hover:underline">
            Verifikasi nanti
          </button>
        )}
      </div>

      <div className="sticky bottom-0 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <div className="mx-auto max-w-lg">
          <Button block size="lg" loading={verifying} disabled={code.length !== LENGTH} onClick={() => verify()}>
            Verifikasi
          </Button>
        </div>
      </div>
    </div>
  )
}
