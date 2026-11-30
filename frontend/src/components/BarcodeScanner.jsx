import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Camera, CameraOff, Flashlight, Keyboard, X } from 'lucide-react'
import Button from './ui/Button'

const READER_ID = 'barcode-reader'

/** Kamera live (getUserMedia) hanya diizinkan browser di HTTPS atau localhost. */
const canUseLiveCamera = () => window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia)

/**
 * Scanner kamera layar penuh.
 * - `status`: pesan hasil scan dari pemanggil (misal barang tidak ditemukan), kamera tetap menyala.
 * - Di HTTP (atau bila kamera live gagal), otomatis beralih ke "Foto Barcode":
 *   memotret lewat kamera bawaan lalu barcode dibaca dari foto tersebut.
 */
export default function BarcodeScanner({ open, onClose, onDetected, title = 'Scan Barcode', status }) {
  const scannerRef = useRef(null)
  const photoInputRef = useRef(null)
  const lastRef = useRef({ code: '', at: 0 })
  const onDetectedRef = useRef(onDetected)
  onDetectedRef.current = onDetected
  const [error, setError] = useState(null)
  const [photoMode, setPhotoMode] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoStatus, setPhotoStatus] = useState(null)
  const [torch, setTorch] = useState({ supported: false, on: false })
  const [manual, setManual] = useState('')
  const [showManual, setShowManual] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    let startPromise = null
    lastRef.current = { code: '', at: 0 }
    setError(null)
    setPhotoMode(false)
    setPhotoStatus(null)
    setShowManual(false)

    import('html5-qrcode').then(({ Html5Qrcode, Html5QrcodeSupportedFormats: F }) => {
      if (cancelled) return
      const scanner = new Html5Qrcode(READER_ID, {
        verbose: false,
        formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.CODE_93, F.ITF, F.QR_CODE],
        useBarCodeDetectorIfSupported: true,
      })
      scannerRef.current = scanner

      if (!canUseLiveCamera()) {
        setPhotoMode(true)
        setError('Situs ini belum HTTPS, jadi kamera live diblokir browser. Gunakan Foto Barcode: potret barcode, lalu kode dibaca otomatis.')
        return
      }

      startPromise = scanner
        .start(
          { facingMode: 'environment' },
          {
            fps: 12,
            qrbox: (w, h) => ({ width: Math.min(w * 0.8, 340), height: Math.min(h * 0.4, 170) }),
          },
          (text) => {
            const code = text.trim()
            const now = Date.now()
            // Abaikan pembacaan berulang dari barcode yang sama
            if (code === lastRef.current.code && now - lastRef.current.at < 1800) return
            lastRef.current = { code, at: now }
            navigator.vibrate?.(60)
            onDetectedRef.current(code)
          },
          () => {},
        )
        .then(() => {
          if (cancelled) return
          try {
            const caps = scanner.getRunningTrackCameraCapabilities()
            setTorch({ supported: caps.torchFeature().isSupported(), on: false })
          } catch {
            setTorch({ supported: false, on: false })
          }
        })
        .catch((err) => {
          if (cancelled) return
          setError(
            String(err).includes('NotAllowed')
              ? 'Izin kamera ditolak. Izinkan akses kamera di pengaturan browser, atau gunakan Foto Barcode.'
              : 'Kamera live tidak dapat dibuka. Gunakan Foto Barcode atau ketik kode manual.',
          )
          setPhotoMode(true)
        })
    })

    return () => {
      cancelled = true
      const scanner = scannerRef.current
      scannerRef.current = null
      if (scanner) {
        // Tunggu kamera selesai menyala sebelum dimatikan.
        Promise.resolve(startPromise)
          .then(() => (scanner.isScanning ? scanner.stop() : null))
          .catch(() => {})
          .finally(() => {
            try {
              scanner.clear()
            } catch {
              // elemen sudah dilepas
            }
          })
      }
    }
  }, [open])

  async function toggleTorch() {
    try {
      const next = !torch.on
      await scannerRef.current.getRunningTrackCameraCapabilities().torchFeature().apply(next)
      setTorch((t) => ({ ...t, on: next }))
    } catch {
      setTorch({ supported: false, on: false })
    }
  }

  async function scanPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // agar foto berikutnya tetap memicu onChange
    if (!file || !scannerRef.current) return
    setPhotoBusy(true)
    setPhotoStatus(null)
    try {
      const code = (await scannerRef.current.scanFile(file, false)).trim()
      navigator.vibrate?.(60)
      onDetectedRef.current(code)
    } catch {
      setPhotoStatus({
        tone: 'error',
        message: 'Barcode tidak terbaca. Foto lebih dekat, lurus, dan pastikan cukup terang.',
      })
    } finally {
      setPhotoBusy(false)
    }
  }

  function submitManual(e) {
    e.preventDefault()
    const code = manual.trim()
    if (!code) return
    onDetectedRef.current(code)
    setManual('')
  }

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-60 flex flex-col bg-slate-950 text-white print:hidden">
      <div className="flex items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3">
        <button onClick={onClose} aria-label="Tutup" className="flex size-11 items-center justify-center rounded-full hover:bg-white/10">
          <X className="size-6" />
        </button>
        <h2 className="text-base font-semibold">{title}</h2>
        {torch.supported ? (
          <button
            onClick={toggleTorch}
            aria-label="Senter"
            className={`flex size-11 items-center justify-center rounded-full ${torch.on ? 'bg-white text-slate-900' : 'hover:bg-white/10'}`}
          >
            <Flashlight className="size-5" />
          </button>
        ) : (
          <span className="size-11" />
        )}
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        <div id={READER_ID} className="w-full max-w-xl [&_video]:w-full! [&_video]:object-cover" />
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
            <CameraOff className="size-12 text-slate-400" />
            <p className="max-w-sm text-sm text-slate-300">{error}</p>
            {photoMode && (
              <Button size="lg" icon={Camera} loading={photoBusy} onClick={() => photoInputRef.current?.click()}>
                Foto Barcode
              </Button>
            )}
          </div>
        )}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={scanPhoto}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        />
      </div>

      <div className="space-y-3 px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
        {(photoStatus || status) && (
          <div
            className={`rounded-xl px-4 py-3 text-center text-sm font-medium ${(photoStatus || status).tone === 'error' ? 'bg-red-500/20 text-red-200' : 'bg-emerald-500/20 text-emerald-200'}`}
          >
            {(photoStatus || status).message}
          </div>
        )}
        {!error && !status && <p className="text-center text-sm text-slate-300">Arahkan kamera ke barcode barang</p>}
        {showManual ? (
          <form onSubmit={submitManual} className="flex gap-2">
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="Ketik kode barang"
              inputMode="numeric"
              autoFocus
              className="h-12 flex-1 rounded-xl bg-white/10 px-4 text-white placeholder:text-slate-400 focus:ring-2 focus:ring-primary-400 focus:outline-none"
            />
            <Button type="submit">Tambah</Button>
          </form>
        ) : (
          <button
            onClick={() => setShowManual(true)}
            className="mx-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm text-slate-300 hover:bg-white/10"
          >
            <Keyboard className="size-4" /> Ketik kode manual
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}
