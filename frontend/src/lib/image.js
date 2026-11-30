// Foto barang diperkecil di browser sebelum diunggah: hemat kuota hosting gratisan,
// cepat dimuat di HP, dan server tidak butuh ekstensi GD.

const MAX_SIDE = 800
const QUALITY = 0.82
const FETCH_TIMEOUT_MS = 15000

function loadImage(blob) {
  const url = URL.createObjectURL(blob)
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('File bukan gambar yang didukung.'))
    }
    img.src = url
  })
}

/** Ubah foto (File/Blob) menjadi JPEG dengan sisi terpanjang maks. 800px. */
export async function shrinkImage(blob) {
  const img = await loadImage(blob)
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // latar putih untuk PNG transparan
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Foto tidak dapat diproses.'))), 'image/jpeg', QUALITY)
  })
}

/** Unduh foto dari URL luar (harus mengizinkan CORS) lalu perkecil. */
export async function fetchImage(url, signal) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS)
  signal?.addEventListener('abort', () => ctrl.abort())
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await shrinkImage(await res.blob())
  } finally {
    clearTimeout(timer)
  }
}
