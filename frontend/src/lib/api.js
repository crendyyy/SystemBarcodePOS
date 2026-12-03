const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const TOKEN_KEY = 'pos_token'

export class ApiError extends Error {
  constructor(message, status = 0, errors = {}, code = null) {
    super(message)
    this.status = status
    this.errors = errors
    this.code = code
  }
}

/** URL foto barang (kolom `image` berisi nama file), atau null bila belum ada foto. */
export function productImageUrl(image) {
  return image ? `${BASE_URL}/uploads/products/${encodeURIComponent(image)}` : null
}

let unauthorizedHandler = null
let unverifiedHandler = null

export function onUnauthorized(handler) {
  unauthorizedHandler = handler
}

/** Dipanggil bila server menolak karena email pemilik belum diverifikasi (kode OTP). */
export function onEmailUnverified(handler) {
  unverifiedHandler = handler
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // localStorage tidak tersedia (mode privat) — sesi hanya bertahan di memori
  }
}

// Proteksi anti-bot hosting gratisan (InfinityFree) membalas halaman HTML berisi skrip
// pengecekan (aes.js, cookie `__test`) bila cookie-nya belum ada atau kedaluwarsa. Ini sering
// terjadi di Safari iPhone, yang membatasi umur cookie buatan JavaScript sekitar 7 hari.
const CHALLENGE_KEY = 'pos_challenge_reload'

function isBotChallenge(text) {
  return /aes\.js|__test/.test(text)
}

/** true bila halaman sudah pernah dimuat ulang karena pengecekan (cegah muat ulang tanpa henti). */
function challengeReloaded() {
  try {
    if (sessionStorage.getItem(CHALLENGE_KEY)) return true
    sessionStorage.setItem(CHALLENGE_KEY, '1')
    return false
  } catch {
    return true
  }
}

function markChallengeOk() {
  try {
    sessionStorage.removeItem(CHALLENGE_KEY)
  } catch {
    // sessionStorage tidak tersedia
  }
}

/**
 * Panggil API backend. Mengembalikan isi `data` dari respons,
 * atau melempar ApiError berisi pesan & error per field.
 */
export async function api(path, { method = 'GET', body, params, signal } = {}) {
  let url = BASE_URL + path
  if (params) {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') qs.append(key, value)
    })
    const s = qs.toString()
    if (s) url += `?${s}`
  }

  const headers = { Accept: 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  // FormData (unggah file): biarkan browser mengisi Content-Type multipart beserta boundary.
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  // Hosting gratisan sering memblokir PUT/DELETE; kirim sebagai POST + override.
  let httpMethod = method
  if (!['GET', 'POST'].includes(method)) {
    headers['X-HTTP-Method-Override'] = method
    httpMethod = 'POST'
  }

  let response
  try {
    response = await fetch(url, {
      method: httpMethod,
      headers,
      body: body === undefined || isForm ? body : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.')
  }

  let text = ''
  try {
    text = await response.text()
  } catch {
    // isi respons gagal dibaca, ditangani sebagai respons tidak dikenali di bawah
  }
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    if (isBotChallenge(text)) {
      // Muat ulang sekali agar browser menjalankan pengecekan hosting & mendapat cookie baru.
      if (!challengeReloaded()) {
        location.reload()
        return new Promise(() => {})
      }
      throw new ApiError(
        'Browser menolak cookie pengaman hosting. Matikan "Blokir Semua Cookie" di pengaturan browser (Safari: Pengaturan → Safari), lalu muat ulang halaman.',
        response.status,
      )
    }
    throw new ApiError('Server memberikan respons yang tidak dikenali.', response.status)
  }
  markChallengeOk()

  if (!response.ok) {
    if (response.status === 401 && token && unauthorizedHandler) unauthorizedHandler()
    if (json?.code === 'email_belum_terverifikasi' && unverifiedHandler) unverifiedHandler()
    throw new ApiError(json?.message || 'Terjadi kesalahan.', response.status, json?.errors || {}, json?.code || null)
  }
  return json.data
}
