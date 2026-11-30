import { Link } from 'react-router'
import { ChevronRight, Plus, UserPlus } from 'lucide-react'
import { useApi } from '../../lib/useApi'
import PageHeader, { PageBody } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Avatar } from '../../components/ui/Controls'
import { Badge, EmptyState, ErrorState, Skeleton } from '../../components/ui/Feedback'

export default function Users() {
  const { data: users, error, loading, reload } = useApi('/users')

  return (
    <>
      <PageHeader
        title="Kelola Pengguna"
        back="/akun"
        showBell={false}
        actions={
          <div className="hidden md:block">
            <Button to="/akun/pengguna/tambah" icon={Plus} size="sm">
              Tambah Kasir
            </Button>
          </div>
        }
      />
      <PageBody narrow>
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading && !users ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="Belum ada kasir"
            message="Buat akun untuk kasir agar mereka bisa melakukan transaksi dengan akunnya sendiri."
            action={<Button to="/akun/pengguna/tambah" icon={Plus}>Tambah Kasir</Button>}
          />
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Daftar Kasir</h2>
              <span className="text-sm text-slate-500">{users.length} pengguna</span>
            </div>
            <ul className="space-y-3">
              {users.map((u) => (
                <li key={u.id}>
                  <Link
                    to={`/akun/pengguna/${u.id}`}
                    className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 hover:border-primary-300"
                  >
                    <Avatar name={u.full_name} className={u.is_active ? '' : 'bg-slate-200 text-slate-500'} />
                    <div className="min-w-0 flex-1">
                      <p className={`font-semibold ${u.is_active ? 'text-slate-900' : 'text-slate-500'}`}>{u.full_name}</p>
                      <p className="truncate text-sm text-slate-500">@{u.username}</p>
                    </div>
                    {u.is_active ? <Badge tone="green">Aktif</Badge> : <Badge tone="slate">Nonaktif</Badge>}
                    <ChevronRight className="size-5 text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </PageBody>

      <Link
        to="/akun/pengguna/tambah"
        aria-label="Tambah kasir"
        className="fixed right-4 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-primary-600 text-white shadow-lg hover:bg-primary-700 md:hidden"
      >
        <Plus className="size-7" />
      </Link>
    </>
  )
}
