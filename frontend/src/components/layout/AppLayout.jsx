import { NavLink, Outlet } from 'react-router'
import { Bell, History, House, Package, PackagePlus, ScanBarcode, User } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useNotifications } from '../../context/NotificationContext'
import { Avatar } from '../ui/Controls'
import { ROLE_LABEL } from '../../lib/format'

const NAV = [
  { to: '/', label: 'Beranda', icon: House, end: true },
  { to: '/barang', label: 'Barang', icon: Package },
  { to: '/kasir', label: 'Kasir', icon: ScanBarcode },
  { to: '/riwayat', label: 'Riwayat', icon: History },
  { to: '/akun', label: 'Akun', icon: User },
]

/** Menu tambahan yang hanya muncul di sidebar tablet/desktop. */
const SIDEBAR_EXTRA = [
  { to: '/barang-masuk', label: 'Barang Masuk', icon: PackagePlus },
  { to: '/notifikasi', label: 'Notifikasi', icon: Bell },
]

/**
 * Kerangka aplikasi.
 * HP: bottom navigation (disembunyikan di sub-halaman lewat `showBottomNav`).
 * Tablet (md): rail ikon di kiri. Desktop (lg): sidebar penuh.
 */
export default function AppLayout({ showBottomNav = true }) {
  return (
    <div className="min-h-dvh md:pl-24 lg:pl-64 print:pl-0">
      <Sidebar />
      <main className={showBottomNav ? 'pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0 print:pb-0' : ''}>
        <Outlet />
      </main>
      {showBottomNav && <BottomNav />}
    </div>
  )
}

function Sidebar() {
  const { user, store } = useAuth()
  const { count } = useNotifications()
  const items = [...NAV.slice(0, 2), SIDEBAR_EXTRA[0], ...NAV.slice(2, 4), SIDEBAR_EXTRA[1], NAV[4]]

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col border-r border-slate-200 bg-white md:flex lg:w-64 print:hidden">
      <div className="flex h-18 items-center gap-3 px-5 pt-safe lg:px-6">
        <img src="/logo.png" alt="" className="mx-auto h-auto w-12 shrink-0 lg:mx-0" />
        <div className="hidden min-w-0 lg:block">
          <p className="truncate font-bold text-slate-900">{store?.name || 'Fiveora'}</p>
          <p className="truncate text-xs text-slate-500">Fiveora POS</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-[11px] font-semibold transition-colors lg:flex-row lg:gap-3 lg:px-3 lg:text-sm ${
                isActive ? 'bg-primary-50 text-primary-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="size-6 lg:size-5" />
            <span className="text-center leading-tight">{label}</span>
            {to === '/notifikasi' && count > 0 && (
              <span className="absolute top-1.5 right-4 rounded-full bg-red-500 px-1.5 text-[10px] leading-4 font-bold text-white lg:static lg:ml-auto lg:text-xs lg:leading-5">
                {count}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <NavLink
        to="/akun"
        className="m-3 flex items-center justify-center gap-3 rounded-xl p-2 hover:bg-slate-100 lg:justify-start lg:p-3"
      >
        <Avatar name={user?.full_name} size="sm" />
        <div className="hidden min-w-0 lg:block">
          <p className="truncate text-sm font-semibold text-slate-900">{user?.full_name}</p>
          <p className="truncate text-xs text-slate-500">{ROLE_LABEL[user?.role]}</p>
        </div>
      </NavLink>
    </aside>
  )
}

function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur md:hidden print:hidden">
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {NAV.map(({ to, label, icon: Icon, end }) =>
          to === '/kasir' ? (
            <NavLink key={to} to={to} className="flex flex-col items-center justify-end pb-1.5">
              {({ isActive }) => (
                <>
                  <span
                    className={`-mt-6 mb-0.5 flex size-14 items-center justify-center rounded-full text-white shadow-lg ring-4 ring-white ${
                      isActive ? 'bg-primary-700' : 'bg-primary-600'
                    }`}
                  >
                    <Icon className="size-7" />
                  </span>
                  <span className={`text-[11px] font-semibold ${isActive ? 'text-primary-700' : 'text-slate-600'}`}>{label}</span>
                </>
              )}
            </NavLink>
          ) : (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  isActive ? 'text-primary-700' : 'text-slate-500'
                }`
              }
            >
              <Icon className="size-6" />
              {label}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  )
}
