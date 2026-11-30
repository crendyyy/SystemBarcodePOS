import { Link } from 'react-router'
import { BellRing, CalendarClock, CalendarX, ChevronRight, PackageX, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { useApi } from '../lib/useApi'
import { useNotifications } from '../context/NotificationContext'
import PageHeader, { PageBody } from '../components/layout/PageHeader'
import { Card, EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback'

const TYPES = {
  kedaluwarsa: { icon: CalendarX, className: 'bg-red-50 text-red-600', group: 'Sudah Kedaluwarsa' },
  habis: { icon: PackageX, className: 'bg-red-50 text-red-600', group: 'Stok Habis' },
  hampir: { icon: CalendarClock, className: 'bg-orange-50 text-orange-600', group: 'Hampir Kedaluwarsa' },
  menipis: { icon: TriangleAlert, className: 'bg-amber-50 text-amber-600', group: 'Stok Menipis' },
}

export function NotificationIcon({ type }) {
  const { icon: Icon, className } = TYPES[type] || TYPES.menipis
  return (
    <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${className}`}>
      <Icon className="size-5" />
    </span>
  )
}

export default function Notifications() {
  const { data, error, loading, reload } = useApi('/notifications')
  const { refresh } = useNotifications()

  useEffect(() => {
    if (data) refresh()
  }, [data, refresh])

  const groups = Object.keys(TYPES)
    .map((type) => ({ type, ...TYPES[type], items: data?.items.filter((n) => n.type === type) || [] }))
    .filter((g) => g.items.length)

  return (
    <>
      <PageHeader title="Notifikasi" back showBell={false} />
      <PageBody narrow>
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading && !data ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <EmptyState icon={BellRing} title="Tidak ada notifikasi" message="Semua stok aman dan tidak ada barang yang mendekati kedaluwarsa." />
        ) : (
          <div className="space-y-6">
            {groups.map((g) => (
              <section key={g.type}>
                <h2 className="mb-2 text-xs font-semibold tracking-widest text-slate-500 uppercase">
                  {g.group} ({g.items.length})
                </h2>
                <Card className="divide-y divide-slate-100">
                  {g.items.map((n) => (
                    <Link
                      key={n.id}
                      to={n.type === 'habis' || n.type === 'menipis' ? `/barang-masuk?product=${n.product_id}` : `/barang/${n.product_id}`}
                      className="flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50"
                    >
                      <NotificationIcon type={n.type} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">{n.title}</p>
                        <p className="text-sm text-slate-500">{n.message}</p>
                      </div>
                      <ChevronRight className="size-5 shrink-0 text-slate-400" />
                    </Link>
                  ))}
                </Card>
              </section>
            ))}
          </div>
        )}
      </PageBody>
    </>
  )
}
