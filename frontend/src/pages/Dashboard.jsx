import { useState } from 'react'
import { Link } from 'react-router'
import {
  Bell,
  CalendarClock,
  CalendarX,
  ChevronRight,
  Package,
  PackagePlus,
  PackageX,
  Plus,
  ScanBarcode,
  TriangleAlert,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useApi } from '../lib/useApi'
import { greeting, number, parseDate, rupiah, ROLE_LABEL } from '../lib/format'
import PageHeader, { PageBody } from '../components/layout/PageHeader'
import { Badge, Card, ErrorState, Skeleton } from '../components/ui/Feedback'
import { Tabs } from '../components/ui/Controls'
import { NotificationIcon } from './Notifications'

export default function Dashboard() {
  const { user, isOwner } = useAuth()
  const { data, error, loading, reload } = useApi('/dashboard')
  const firstName = user.full_name.split(' ')[0]

  return (
    <>
      <PageHeader title="Beranda" />
      <PageBody>
        <p className="text-sm text-slate-500">{greeting()},</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h2 className="text-2xl font-semibold text-slate-900 md:text-3xl">Halo, {firstName}</h2>
          <Badge tone="blue">{ROLE_LABEL[user.role]}</Badge>
        </div>

        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading && !data ? (
          <DashboardSkeleton />
        ) : (
          <div className="mt-5 space-y-5">
            <TodaySummary today={data.today} isOwner={isOwner} />

            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              <StatCard to="/barang" icon={Package} value={data.counts.total_products} label="Total Barang" tone="blue" />
              <StatCard to="/barang?filter=menipis" icon={TriangleAlert} value={data.counts.low_stock} label="Stok Menipis" tone="amber" />
              <StatCard to="/barang?filter=hampir" icon={CalendarClock} value={data.counts.expiring} label="Hampir Kedaluwarsa" tone="orange" />
              <StatCard to="/barang?filter=kedaluwarsa" icon={CalendarX} value={data.counts.expired} label="Sudah Kedaluwarsa" tone="red" />
            </div>

            <QuickActions isOwner={isOwner} />

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
              <WeekChart week={data.week} isOwner={isOwner} className="lg:col-span-3" />
              <LatestNotifications items={data.notifications} total={data.notification_count} className="lg:col-span-2" />
            </div>
          </div>
        )}
      </PageBody>
    </>
  )
}

function TodaySummary({ today, isOwner }) {
  const items = [
    isOwner && { label: 'Penjualan hari ini', value: rupiah(today.revenue) },
    { label: 'Transaksi', value: number(today.transactions) },
    { label: 'Barang terjual', value: number(today.qty) },
  ].filter(Boolean)
  return (
    <div className="rounded-2xl bg-primary-600 p-4 text-white md:p-5">
      <div className={`grid gap-3 ${isOwner ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-2'}`}>
        {items.map((item, i) => (
          <div key={item.label} className={isOwner && i === 0 ? 'col-span-2 md:col-span-1' : ''}>
            <p className="text-xs text-primary-100">{item.label}</p>
            <p className={`font-bold ${isOwner && i === 0 ? 'text-2xl md:text-3xl' : 'text-xl md:text-2xl'}`}>{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

const TONES = {
  blue: 'bg-primary-50 text-primary-600',
  amber: 'bg-amber-50 text-amber-600',
  orange: 'bg-orange-50 text-orange-600',
  red: 'bg-red-50 text-red-600',
}

function StatCard({ to, icon: Icon, value, label, tone }) {
  return (
    <Link
      to={to}
      className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-primary-300"
    >
      <div className="flex items-center gap-3">
        <span className={`flex size-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
          <Icon className="size-5" />
        </span>
        <span className="text-3xl font-bold text-slate-900">{number(value)}</span>
      </div>
      <p className="mt-2 text-sm font-semibold text-slate-800">{label}</p>
      <p className="mt-3 flex items-center gap-1 text-xs text-slate-500 group-hover:text-primary-700">
        Lihat detail <ChevronRight className="size-3.5" />
      </p>
    </Link>
  )
}

function QuickActions({ isOwner }) {
  const actions = [
    { to: '/kasir', icon: ScanBarcode, label: 'Transaksi Baru' },
    { to: '/barang-masuk', icon: PackagePlus, label: 'Barang Masuk' },
    isOwner && { to: '/barang/tambah', icon: Plus, label: 'Tambah Barang' },
    { to: '/barang?filter=habis', icon: PackageX, label: 'Stok Habis' },
  ].filter(Boolean)
  return (
    <div className="-mx-4 flex gap-3 overflow-x-auto px-4 scrollbar-none md:mx-0 md:grid md:grid-cols-4 md:px-0">
      {actions.map(({ to, icon: Icon, label }) => (
        <Link
          key={to}
          to={to}
          className="flex shrink-0 items-center gap-2.5 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-800 ring-1 ring-slate-200 hover:ring-primary-300"
        >
          <Icon className="size-5 text-primary-600" />
          {label}
        </Link>
      ))}
    </div>
  )
}

function WeekChart({ week, isOwner, className }) {
  const [metric, setMetric] = useState('qty')
  const values = week.map((d) => d[metric] ?? 0)
  const max = Math.max(...values, 1)
  const total = values.reduce((a, b) => a + b, 0)
  const fmt = metric === 'revenue' ? (v) => (v >= 1000 ? `${number(Math.round(v / 1000))}rb` : number(v)) : number

  return (
    <Card className={`p-4 md:p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">{metric === 'qty' ? 'Barang Keluar' : 'Omzet'} 7 Hari</h3>
          <p className="text-sm text-slate-500">
            Total {metric === 'qty' ? `${number(total)} barang` : rupiah(total)}
          </p>
        </div>
        {isOwner && (
          <div className="w-44">
            <Tabs
              value={metric}
              onChange={setMetric}
              tabs={[
                { value: 'qty', label: 'Barang' },
                { value: 'revenue', label: 'Omzet' },
              ]}
            />
          </div>
        )}
      </div>
      <div className="mt-5 flex h-48 items-end gap-2 border-b border-slate-200 md:gap-4" role="img" aria-label={`Grafik ${metric === 'qty' ? 'barang keluar' : 'omzet'} 7 hari terakhir`}>
        {week.map((d, i) => {
          const v = values[i]
          const isToday = i === week.length - 1
          return (
            <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[11px] font-semibold text-slate-600">{v > 0 ? fmt(v) : ''}</span>
              <div
                className={`w-full max-w-12 rounded-t-md ${isToday ? 'bg-primary-600' : 'bg-primary-300'}`}
                style={{ height: `${Math.max((v / max) * 85, v > 0 ? 3 : 0)}%` }}
                title={`${d.date}: ${metric === 'revenue' ? rupiah(v) : `${v} barang`}`}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex gap-2 md:gap-4">
        {week.map((d, i) => (
          <span key={d.date} className={`flex-1 text-center text-xs ${i === week.length - 1 ? 'font-semibold text-primary-700' : 'text-slate-500'}`}>
            {i === week.length - 1 ? 'Hari ini' : parseDate(d.date).toLocaleDateString('id-ID', { weekday: 'short' })}
          </span>
        ))}
      </div>
    </Card>
  )
}

function LatestNotifications({ items, total, className }) {
  return (
    <Card className={`p-4 md:p-5 ${className}`}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">Notifikasi Terbaru</h3>
        <Link to="/notifikasi" className="text-sm font-semibold text-primary-700 hover:underline">
          Lihat Semua{total > items.length ? ` (${total})` : ''}
        </Link>
      </div>
      {items.length === 0 ? (
        <div className="flex flex-col items-center py-8 text-center text-sm text-slate-500">
          <Bell className="mb-2 size-8 text-slate-300" />
          Semua stok aman. Tidak ada notifikasi.
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {items.map((n) => (
            <li key={n.id}>
              <Link to={`/barang/${n.product_id}`} className="flex items-center gap-3 py-3">
                <NotificationIcon type={n.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{n.title}</p>
                  <p className="truncate text-xs text-slate-500">{n.message}</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="mt-5 space-y-5">
      <Skeleton className="h-24" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  )
}
