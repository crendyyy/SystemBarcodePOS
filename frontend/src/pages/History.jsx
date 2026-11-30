import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ChevronLeft, ChevronRight, ClipboardList, Receipt as ReceiptIcon } from 'lucide-react'
import { useApi, useDebounce } from '../lib/useApi'
import { formatTime, number, PAYMENT_LABEL, parseDate, rupiah, todayISO, toISODate } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import PageHeader, { PageBody } from '../components/layout/PageHeader'
import { Chip, SearchInput, Tabs } from '../components/ui/Controls'
import { Badge, Card, EmptyState, ErrorState, Skeleton } from '../components/ui/Feedback'
import MovementRow from '../components/MovementRow'

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

/** Senin dari minggu yang memuat tanggal tsb. */
function mondayOf(date) {
  const d = new Date(date)
  const offset = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - offset)
  d.setHours(0, 0, 0, 0)
  return d
}

export default function History() {
  const { isOwner } = useAuth()
  const [params, setParams] = useSearchParams()
  const selected = params.get('tanggal') || todayISO()
  const tab = params.get('tab') || 'transaksi'
  const [search, setSearch] = useState('')
  const [direction, setDirection] = useState('')
  const q = useDebounce(search, 300)

  function update(next) {
    const p = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)))
    setParams(p, { replace: true })
  }

  const monday = useMemo(() => mondayOf(parseDate(selected)), [selected])
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday)
        d.setDate(monday.getDate() + i)
        return d
      }),
    [monday],
  )
  const from = toISODate(days[0])
  const to = toISODate(days[6])
  const { data: activity } = useApi('/history/days', { from, to })

  function shiftWeek(delta) {
    const d = new Date(parseDate(selected))
    d.setDate(d.getDate() + delta * 7)
    const iso = toISODate(d)
    update({ tanggal: iso > todayISO() ? todayISO() : iso })
  }

  const isThisWeek = to >= todayISO()

  return (
    <>
      <PageHeader title="Riwayat" />
      <PageBody>
        <Card className="p-3 md:p-4">
          <div className="flex items-center justify-between px-1">
            <p className="font-semibold text-slate-900">
              {parseDate(selected).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            </p>
            <div className="flex items-center gap-1">
              {selected !== todayISO() && (
                <button onClick={() => update({ tanggal: '' })} className="mr-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-primary-700 hover:bg-primary-50">
                  Hari ini
                </button>
              )}
              <button onClick={() => shiftWeek(-1)} aria-label="Minggu sebelumnya" className="flex size-10 items-center justify-center rounded-full hover:bg-slate-100">
                <ChevronLeft className="size-5" />
              </button>
              <button
                onClick={() => shiftWeek(1)}
                disabled={isThisWeek}
                aria-label="Minggu berikutnya"
                className="flex size-10 items-center justify-center rounded-full hover:bg-slate-100 disabled:text-slate-300"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1">
            {days.map((d, i) => {
              const iso = toISODate(d)
              const active = iso === selected
              const future = iso > todayISO()
              const act = activity?.[iso]
              const hasActivity = act && (tab === 'transaksi' ? act.sales : act.stock || act.sales)
              return (
                <button
                  key={iso}
                  disabled={future}
                  onClick={() => update({ tanggal: iso === todayISO() ? '' : iso })}
                  className={`flex flex-col items-center gap-1 rounded-xl py-2 transition-colors disabled:opacity-40 ${
                    active ? 'bg-primary-600 text-white' : 'hover:bg-slate-100'
                  }`}
                >
                  <span className={`text-xs ${active ? 'text-primary-100' : 'text-slate-500'}`}>{DAY_NAMES[i]}</span>
                  <span className="text-lg font-semibold">{d.getDate()}</span>
                  <span className={`size-1.5 rounded-full ${hasActivity ? (active ? 'bg-white' : 'bg-primary-500') : 'bg-transparent'}`} />
                </button>
              )
            })}
          </div>
        </Card>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_minmax(0,22rem)]">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={tab === 'transaksi' ? 'Cari no. transaksi, kasir, barang' : 'Cari nama atau kode barang'}
          />
          <Tabs
            value={tab}
            onChange={(v) => update({ tab: v === 'transaksi' ? '' : v })}
            tabs={[
              { value: 'transaksi', label: 'Transaksi' },
              { value: 'stok', label: 'Pergerakan Stok' },
            ]}
          />
        </div>

        {tab === 'transaksi' ? (
          <SalesList date={selected} q={q} isOwner={isOwner} />
        ) : (
          <>
            <div className="mt-4 flex gap-2">
              <Chip active={!direction} onClick={() => setDirection('')}>
                Semua
              </Chip>
              <Chip active={direction === 'masuk'} onClick={() => setDirection('masuk')}>
                Stok Masuk
              </Chip>
              <Chip active={direction === 'keluar'} onClick={() => setDirection('keluar')}>
                Stok Keluar
              </Chip>
            </div>
            <MovementList date={selected} q={q} direction={direction} />
          </>
        )}
      </PageBody>
    </>
  )
}

function SalesList({ date, q, isOwner }) {
  const { data, error, loading, reload } = useApi('/sales', { date, q })

  if (error) return <ErrorState error={error} onRetry={reload} />
  if (loading && !data) return <ListSkeleton />

  return (
    <div className="mt-4">
      {isOwner && data.items.length > 0 && (
        <div className="mb-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-primary-50 p-3">
            <p className="text-xs text-primary-700">Total penjualan</p>
            <p className="text-lg font-bold text-primary-900">{rupiah(data.summary.total)}</p>
          </div>
          <div className="rounded-xl bg-slate-100 p-3">
            <p className="text-xs text-slate-600">Jumlah transaksi</p>
            <p className="text-lg font-bold text-slate-900">{number(data.summary.count)}</p>
          </div>
        </div>
      )}
      {data.items.length === 0 ? (
        <EmptyState icon={ReceiptIcon} title="Tidak ada transaksi" message={q ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi pada tanggal ini.'} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {data.items.map((s) => (
            <li key={s.id}>
              <Link
                to={`/struk/${s.id}`}
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-primary-300"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                  <ReceiptIcon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-900">{s.invoice_no}</p>
                    {s.payment_method !== 'tunai' && <Badge tone="blue">{PAYMENT_LABEL[s.payment_method]}</Badge>}
                  </div>
                  <p className="truncate text-xs text-slate-500">{s.items_summary}</p>
                  <p className="text-xs text-slate-500">
                    {formatTime(s.created_at)} • {s.cashier_name} • {s.total_items} item
                  </p>
                </div>
                <p className="shrink-0 font-bold text-slate-900">{rupiah(s.total)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function MovementList({ date, q, direction }) {
  const { data, error, loading, reload } = useApi('/stock-movements', { date, q, direction, limit: 200 })

  if (error) return <ErrorState error={error} onRetry={reload} />
  if (loading && !data) return <ListSkeleton />
  if (data.items.length === 0) {
    return <EmptyState icon={ClipboardList} title="Tidak ada pergerakan stok" message="Belum ada barang masuk/keluar pada tanggal ini." />
  }
  return (
    <Card className="mt-4 divide-y divide-slate-100 px-4">
      {data.items.map((m) => (
        <MovementRow key={m.id} movement={m} showProduct />
      ))}
    </Card>
  )
}

function ListSkeleton() {
  return (
    <div className="mt-4 space-y-3">
      {[1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-20" />
      ))}
    </div>
  )
}
