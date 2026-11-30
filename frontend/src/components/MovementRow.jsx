import { Link } from 'react-router'
import { MOVEMENT_LABEL, relativeDateTime } from '../lib/format'

/** Satu baris riwayat pergerakan stok (+12 Barang Masuk …). */
export default function MovementRow({ movement: m, showProduct = false }) {
  const positive = m.qty > 0
  const detail = [
    relativeDateTime(m.created_at),
    m.user_name,
    m.supplier && `Supplier: ${m.supplier}`,
    m.type === 'penyesuaian' && m.note,
  ]
    .filter(Boolean)
    .join(' • ')

  const content = (
    <>
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
        }`}
      >
        {positive ? '+' : '−'}
        {Math.abs(m.qty)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-slate-900">{showProduct ? m.product_name : MOVEMENT_LABEL[m.type]}</p>
        <p className="truncate text-xs text-slate-500">
          {showProduct && <span className="font-medium text-slate-600">{MOVEMENT_LABEL[m.type]} · </span>}
          {detail}
        </p>
      </div>
      <span className="shrink-0 text-xs text-slate-500">Sisa {m.stock_after}</span>
    </>
  )

  const cls = 'flex items-center gap-3 py-3'
  if (m.sale_id) {
    return (
      <Link to={`/struk/${m.sale_id}`} className={`${cls} hover:bg-slate-50`}>
        {content}
      </Link>
    )
  }
  if (showProduct) {
    return (
      <Link to={`/barang/${m.product_id}`} className={`${cls} hover:bg-slate-50`}>
        {content}
      </Link>
    )
  }
  return <div className={cls}>{content}</div>
}
