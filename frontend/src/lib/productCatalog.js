// Cari nama & foto barang dari barcode lewat database terbuka Open Food Facts.
// Dipanggil langsung dari browser (CORS terbuka, tanpa API key) agar tidak membebani hosting.
// product_type=all ikut mencari di Open Beauty/Products Facts (sabun, sampo, dll.) lewat redirect.

const API = 'https://world.openfoodfacts.org/api/v2/product/'
const FIELDS = 'product_name,product_name_id,brands,quantity,image_front_url,image_url'
const TIMEOUT_MS = 8000

/** Hanya barcode retail (EAN-8, UPC-A, EAN-13, GTIN-14) yang dicari. */
export function isRetailBarcode(code) {
  return /^\d{8,14}$/.test(code)
}

const squash = (s) => s.toLowerCase().replace(/\s+/g, '')

/** Susun nama siap pakai, misal "Le Minerale Air Mineral Pegunungan 600ml". */
function buildName(p) {
  let name = (p.product_name_id || p.product_name || '').trim()
  if (!name) return null

  const brands = (p.brands || '').split(',').map((b) => b.trim()).filter(Boolean)
  if (brands.length && !brands.some((b) => squash(name).includes(squash(b)))) {
    name = `${brands[0]} ${name}`
  }
  const qty = (p.quantity || '').trim()
  if (qty && !squash(name).includes(squash(qty))) {
    name = `${name} ${qty}`
  }
  return name.replace(/\s+/g, ' ').slice(0, 150)
}

/**
 * @returns {Promise<{name: string|null, imageUrl: string|null}|null>} data barang,
 *   atau null bila tidak ada di database.
 * Melempar error bila offline/timeout (dibedakan dari "tidak ditemukan").
 */
export async function lookupProduct(code, signal) {
  // Gabung sinyal pemanggil + batas waktu secara manual (AbortSignal.any belum ada di iPad/iOS lama).
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  signal?.addEventListener('abort', () => ctrl.abort())
  try {
    const res = await fetch(`${API}${encodeURIComponent(code)}.json?product_type=all&fields=${FIELDS}`, {
      signal: ctrl.signal,
    })
    // 404 = tidak ditemukan; tetap berisi JSON dengan status 0.
    if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const p = data.status === 1 && data.product
    if (!p) return null
    return { name: buildName(p), imageUrl: p.image_front_url || p.image_url || null }
  } finally {
    clearTimeout(timer)
  }
}
