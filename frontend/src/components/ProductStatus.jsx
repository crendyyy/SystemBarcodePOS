import { useState } from 'react'
import { Package } from 'lucide-react'
import { productImageUrl } from '../lib/api'
import { Badge } from './ui/Feedback'

const STOCK = {
  tersedia: { tone: 'green', label: 'Tersedia' },
  menipis: { tone: 'amber', label: 'Stok tipis' },
  habis: { tone: 'red', label: 'Stok habis' },
}

export function StockBadge({ status }) {
  const s = STOCK[status] || STOCK.tersedia
  return <Badge tone={s.tone}>{s.label}</Badge>
}

export function ExpiryBadge({ product }) {
  if (product.expiry_status === 'kedaluwarsa') return <Badge tone="red">Kedaluwarsa</Badge>
  if (product.expiry_status === 'hampir') {
    const d = product.days_to_expiry
    return <Badge tone="orange">{d === 0 ? 'Exp. hari ini' : `Exp. ${d} hari`}</Badge>
  }
  return null
}

/** Foto barang; ikon kotak bila belum ada foto atau foto gagal dimuat. `src` untuk pratinjau lokal. */
export function ProductThumb({ image, src, className = 'size-16' }) {
  const url = src || productImageUrl(image)
  const [failed, setFailed] = useState(null)
  const box = `flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-slate-400 ${className}`
  if (!url || failed === url) {
    return (
      <div className={box}>
        <Package className="size-1/2" strokeWidth={1.5} />
      </div>
    )
  }
  return (
    <div className={`${box} border border-slate-200 bg-white`}>
      <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(url)} className="size-full object-contain" />
    </div>
  )
}
