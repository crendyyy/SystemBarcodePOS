import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { useAuth } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationContext'
import AppLayout from './components/layout/AppLayout'
import { PageLoader } from './components/ui/Feedback'

const Login = lazy(() => import('./pages/auth/Login'))
const Register = lazy(() => import('./pages/auth/Register'))
const RegisterSuccess = lazy(() => import('./pages/auth/RegisterSuccess'))
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Products = lazy(() => import('./pages/products/Products'))
const ProductForm = lazy(() => import('./pages/products/ProductForm'))
const ProductDetail = lazy(() => import('./pages/products/ProductDetail'))
const StockIn = lazy(() => import('./pages/products/StockIn'))
const Cashier = lazy(() => import('./pages/cashier/Cashier'))
const Receipt = lazy(() => import('./pages/cashier/Receipt'))
const History = lazy(() => import('./pages/History'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Account = lazy(() => import('./pages/account/Account'))
const Settings = lazy(() => import('./pages/account/Settings'))
const Help = lazy(() => import('./pages/account/Help'))
const Users = lazy(() => import('./pages/users/Users'))
const UserForm = lazy(() => import('./pages/users/UserForm'))
const UserDetail = lazy(() => import('./pages/users/UserDetail'))

function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/masuk" replace state={{ from: location.pathname }} />
  return <Outlet />
}

/** Pemilik wajib memverifikasi email (kode OTP) sebelum memakai aplikasi. */
function RequireVerified() {
  const { user } = useAuth()
  const location = useLocation()
  if (user.must_verify_email) return <Navigate to="/verifikasi-email" replace state={{ from: location.pathname }} />
  return (
    <NotificationProvider>
      <Outlet />
    </NotificationProvider>
  )
}

function RequireOwner() {
  const { isOwner } = useAuth()
  return isOwner ? <Outlet /> : <Navigate to="/" replace />
}

function GuestOnly() {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  return user ? <Navigate to="/" replace /> : <Outlet />
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/masuk" element={<Login />} />
          <Route path="/daftar" element={<Register />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="/verifikasi-email" element={<VerifyEmail />} />

          <Route element={<RequireVerified />}>
            <Route path="/daftar/berhasil" element={<RegisterSuccess />} />

            {/* Halaman utama: dengan bottom navigation di HP */}
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="/barang" element={<Products />} />
              <Route path="/kasir" element={<Cashier />} />
              <Route path="/riwayat" element={<History />} />
              <Route path="/akun" element={<Account />} />
            </Route>

            {/* Sub-halaman: tanpa bottom navigation di HP */}
            <Route element={<AppLayout showBottomNav={false} />}>
              <Route path="/barang/:id" element={<ProductDetail />} />
              <Route path="/barang-masuk" element={<StockIn />} />
              <Route path="/struk/:id" element={<Receipt />} />
              <Route path="/notifikasi" element={<Notifications />} />
              <Route path="/akun/pengaturan" element={<Settings />} />
              <Route path="/akun/bantuan" element={<Help />} />

              <Route element={<RequireOwner />}>
                <Route path="/barang/tambah" element={<ProductForm />} />
                <Route path="/barang/:id/ubah" element={<ProductForm />} />
                <Route path="/akun/pengguna" element={<Users />} />
                <Route path="/akun/pengguna/tambah" element={<UserForm />} />
                <Route path="/akun/pengguna/:id" element={<UserDetail />} />
                <Route path="/akun/pengguna/:id/ubah" element={<UserForm />} />
              </Route>
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
