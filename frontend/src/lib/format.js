const numberFmt = new Intl.NumberFormat('id-ID')

export function rupiah(value) {
  return `Rp${numberFmt.format(Math.round(Number(value) || 0))}`
}

export function number(value) {
  return numberFmt.format(Number(value) || 0)
}

/** "2026-11-03 14:05:00" (waktu lokal toko) -> Date */
export function parseDate(value) {
  if (!value) return null
  if (value instanceof Date) return value
  const [d, t = '00:00:00'] = String(value).split(' ')
  const [y, m, day] = d.split('-').map(Number)
  const [h, min, s] = t.split(':').map(Number)
  return new Date(y, m - 1, day, h || 0, min || 0, s || 0)
}

export function formatDate(value, opts = { day: 'numeric', month: 'long', year: 'numeric' }) {
  const d = parseDate(value)
  return d ? d.toLocaleDateString('id-ID', opts) : '-'
}

export function formatShortDate(value) {
  return formatDate(value, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatTime(value) {
  const d = parseDate(value)
  return d ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'
}

export function formatDateTime(value) {
  return `${formatShortDate(value)}, ${formatTime(value)}`
}

/** Date -> "YYYY-MM-DD" berdasarkan waktu lokal perangkat. */
export function toISODate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayISO() {
  return toISODate(new Date())
}

/** "Hari ini, 09.24" / "Kemarin, 16.10" / "10 Jun, 08.45" */
export function relativeDateTime(value) {
  const d = parseDate(value)
  if (!d) return '-'
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  const time = formatTime(d)
  if (toISODate(d) === toISODate(today)) return `Hari ini, ${time}`
  if (toISODate(d) === toISODate(yesterday)) return `Kemarin, ${time}`
  const sameYear = d.getFullYear() === today.getFullYear()
  return `${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })}, ${time}`
}

export function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Selamat pagi'
  if (h < 15) return 'Selamat siang'
  if (h < 19) return 'Selamat sore'
  return 'Selamat malam'
}

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export const ROLE_LABEL = { owner: 'Pemilik Toko', kasir: 'Kasir' }

export const PAYMENT_LABEL = { tunai: 'Tunai', qris: 'QRIS', transfer: 'Transfer' }

export const MOVEMENT_LABEL = {
  awal: 'Stok Awal',
  masuk: 'Barang Masuk',
  penjualan: 'Terjual',
  penyesuaian: 'Penyesuaian Stok',
}
