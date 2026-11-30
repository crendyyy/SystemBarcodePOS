import { Link, useNavigate } from 'react-router'
import { ArrowLeft, Bell } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useNotifications } from '../../context/NotificationContext'
import { Avatar } from '../ui/Controls'

/**
 * Header halaman. `back` = true untuk kembali ke halaman sebelumnya,
 * atau string path tujuan.
 */
export default function PageHeader({ title, subtitle, back, actions, showBell = true }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { count } = useNotifications()

  function goBack() {
    if (typeof back === 'string') navigate(back)
    else if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/')
  }

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 pt-safe backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 md:h-18 md:px-6">
        {back && (
          <button
            onClick={goBack}
            aria-label="Kembali"
            className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-slate-800 hover:bg-slate-100"
          >
            <ArrowLeft className="size-6" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold text-slate-900 md:text-2xl">{title}</h1>
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
        {actions}
        {showBell && (
          <Link
            to="/notifikasi"
            aria-label={`Notifikasi${count ? ` (${count})` : ''}`}
            className="relative flex size-11 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100"
          >
            <Bell className="size-6" />
            {count > 0 && (
              <span className="absolute top-1.5 right-1.5 flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] leading-5 font-bold text-white ring-2 ring-white">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </Link>
        )}
        <Link to="/akun" aria-label="Akun" className="md:hidden">
          <Avatar name={user?.full_name} size="sm" />
        </Link>
      </div>
    </header>
  )
}

/** Wadah konten halaman dengan lebar maksimum & padding konsisten. */
export function PageBody({ children, className = '', narrow = false }) {
  return (
    <div className={`mx-auto px-4 py-5 md:px-6 md:py-6 ${narrow ? 'max-w-2xl' : 'max-w-6xl'} ${className}`}>{children}</div>
  )
}

/**
 * Tombol aksi yang menempel di bawah layar (HP) / di bawah konten (tablet+).
 * Sertakan <StickyFooterSpacer/> di akhir konten agar tidak tertutup di HP.
 */
export function StickyFooter({ children, narrow = true }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] md:static md:border-0 md:bg-transparent md:px-6 md:pt-0 md:pb-8 print:hidden">
      <div className={`mx-auto ${narrow ? 'max-w-2xl' : 'max-w-6xl'}`}>{children}</div>
    </div>
  )
}

export function StickyFooterSpacer() {
  return <div className="h-24 md:hidden" />
}
