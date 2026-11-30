import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Camera, Images, Info, LoaderCircle, Plus, ScanBarcode, Sparkles, Trash2 } from 'lucide-react'
import { api, productImageUrl } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { isRetailBarcode, lookupProduct } from '../../lib/productCatalog'
import { fetchImage, shrinkImage } from '../../lib/image'
import { useToast } from '../../context/ToastContext'
import { useNotifications } from '../../context/NotificationContext'
import PageHeader, { PageBody, StickyFooter, StickyFooterSpacer } from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Field, Input, MoneyInput, Select } from '../../components/ui/Field'
import { ErrorState, PageLoader } from '../../components/ui/Feedback'
import Modal from '../../components/ui/Modal'
import BarcodeScanner from '../../components/BarcodeScanner'
import { ProductThumb } from '../../components/ProductStatus'

const EMPTY = {
  code: '',
  name: '',
  category_id: '',
  price: '',
  cost_price: '',
  stock: '0',
  min_stock: '5',
  expiry_date: '',
}

export default function ProductForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { refresh: refreshNotif } = useNotifications()
  const { data: categories, setData: setCategories } = useApi('/categories')
  const { data: product, error: loadError } = useApi(isEdit ? `/products/${id}` : null)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [categoryModal, setCategoryModal] = useState(false)
  // Pencarian nama dari katalog / Open Food Facts (hanya saat tambah barang).
  const [lookup, setLookup] = useState(null) // { state: 'loading'|'found'|'exists'|'notfound'|'error', name?, source?, applied?, product? }
  const lookupRef = useRef({ code: '', ctrl: null, autoName: '' })
  const nameRef = useRef(form.name)
  nameRef.current = form.name
  // Foto baru yang diunggah setelah barang disimpan: { blob, preview, source: 'off'|'user' }.
  const [photo, setPhoto] = useState(null)
  const [photoLoading, setPhotoLoading] = useState(false)
  const [offPhoto, setOffPhoto] = useState(null) // foto Open Food Facts untuk kode saat ini (blob), bisa dipakai ulang
  const [removePhoto, setRemovePhoto] = useState(false) // ubah barang: hapus foto lama
  const photoRef = useRef(photo)
  photoRef.current = photo
  // Foto yang tidak boleh ditimpa foto Open Food Facts: pilihan sendiri, atau foto barang yang sudah tersimpan.
  const keepPhotoRef = useRef(false)
  keepPhotoRef.current = photo ? photo.source === 'user' : Boolean(product?.image && !removePhoto)

  useEffect(() => () => lookupRef.current.ctrl?.abort(), [])
  useEffect(() => () => photo && URL.revokeObjectURL(photo.preview), [photo])

  useEffect(() => {
    if (product) {
      setForm({
        code: product.code,
        name: product.name,
        category_id: product.category_id ? String(product.category_id) : '',
        price: product.price,
        cost_price: product.cost_price ?? '',
        stock: String(product.stock),
        min_stock: String(product.min_stock),
        expiry_date: product.expiry_date || '',
      })
      // Barang belum berfoto (misal barang lama): cari fotonya di Open Food Facts. Nama tidak diubah.
      if (!product.image && isRetailBarcode(product.code)) {
        const ctrl = new AbortController()
        lookupRef.current = { ...lookupRef.current, code: product.code, ctrl }
        lookupProduct(product.code, ctrl.signal)
          .then((off) => off?.imageUrl && !ctrl.signal.aborted && loadOffPhoto(off.imageUrl, ctrl))
          .catch(() => {})
      }
    }
  }, [product])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }))
  const setDigits = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value.replace(/\D/g, '') }))

  function applyName(name) {
    lookupRef.current.autoName = name
    setForm((f) => ({ ...f, name }))
  }

  // Nama & foto hasil isi otomatis milik kode lama: kosongkan agar tidak tertukar dengan barang berikutnya.
  // Nama yang diketik dan foto yang dipilih sendiri tidak disentuh.
  function clearAutoFill() {
    const { autoName } = lookupRef.current
    if (autoName && nameRef.current === autoName) applyName('')
    if (photoRef.current?.source === 'off') setPhoto(null)
    setOffPhoto(null)
    setPhotoLoading(false)
  }

  function setNewPhoto(blob, source) {
    setPhoto({ blob, preview: URL.createObjectURL(blob), source })
    setRemovePhoto(false)
  }

  async function pickPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = '' // agar file yang sama bisa dipilih lagi
    if (!file) return
    try {
      setNewPhoto(await shrinkImage(file), 'user')
    } catch (err) {
      toast.error(err.message)
    }
  }

  function deletePhoto() {
    setPhoto(null)
    if (product?.image) setRemovePhoto(true)
  }

  // force: scan/Enter selalu mencari ulang (misal setelah foto/nama dihapus); blur tidak.
  function findName(rawCode, force = false) {
    const code = rawCode.trim()
    const ref = lookupRef.current
    if (!isRetailBarcode(code) || (code === ref.code && !force)) return
    ref.ctrl?.abort()
    const ctrl = new AbortController()
    ref.code = code
    ref.ctrl = ctrl
    setLookup({ state: 'loading' })
    searchProduct(code, ctrl)
  }

  function showName(name, source) {
    // Jangan timpa nama yang sudah diketik sendiri; tawarkan sebagai saran.
    const replace = nameRef.current.trim() === '' || nameRef.current === lookupRef.current.autoName
    if (replace) applyName(name)
    setLookup({ state: 'found', name, source, applied: replace })
  }

  // Nama: katalog barcode di server (cepat, tanpa internet luar) -> Open Food Facts.
  // Foto: hanya Open Food Facts; bila tidak ada, dibiarkan kosong untuk diunggah sendiri.
  async function searchProduct(code, ctrl) {
    let name = null
    try {
      const res = await api('/catalog/lookup', { params: { code } })
      if (ctrl.signal.aborted) return
      // Saat Ubah Barang, kode milik barang ini sendiri bukan duplikat.
      if (res.existing && String(res.existing.id) !== id) return setLookup({ state: 'exists', product: res.existing })
      name = res.name
    } catch {
      // Katalog gagal: tetap coba Open Food Facts.
    }
    if (name) showName(name, 'katalog')

    let off
    try {
      off = await lookupProduct(code, ctrl.signal)
    } catch {
      if (!ctrl.signal.aborted && !name) setLookup({ state: 'error' })
      return
    }
    if (ctrl.signal.aborted) return
    if (!name) {
      if (off?.name) showName(off.name, 'off')
      else setLookup({ state: 'notfound' })
    }
    if (off?.imageUrl) loadOffPhoto(off.imageUrl, ctrl)
  }

  // Slot foto kosong / berisi foto otomatis: langsung diisi. Foto pilihan sendiri atau yang sudah
  // tersimpan tidak ditimpa; foto Open Food Facts ditawarkan lewat tombol "Pakai".
  async function loadOffPhoto(url, ctrl) {
    if (!keepPhotoRef.current) setPhotoLoading(true)
    try {
      const blob = await fetchImage(url, ctrl.signal)
      if (ctrl.signal.aborted) return
      setOffPhoto(blob)
      if (!keepPhotoRef.current) setNewPhoto(blob, 'off')
    } catch {
      // Foto gagal diambil: biarkan kosong, pengguna bisa mengunggah sendiri.
    } finally {
      if (!ctrl.signal.aborted) setPhotoLoading(false)
    }
  }

  function changeCode(e) {
    const code = e.target.value
    setForm((f) => ({ ...f, code }))
    // Kode diubah setelah dicari: batalkan, sembunyikan hasil lama & kosongkan nama otomatisnya.
    if (lookupRef.current.code && code.trim() !== lookupRef.current.code) {
      lookupRef.current.ctrl?.abort()
      lookupRef.current.code = ''
      setLookup(null)
      clearAutoFill()
    }
  }

  function generateCode() {
    // Kode internal untuk barang tanpa barcode, misal: MM-250614-4821
    const d = new Date()
    const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    changeCode({ target: { value: `MM-${stamp}-${Math.floor(1000 + Math.random() * 9000)}` } })
  }

  async function submit(e) {
    e.preventDefault()
    setSaving(true)
    const body = {
      ...form,
      category_id: form.category_id || null,
      cost_price: form.cost_price === '' ? null : form.cost_price,
      expiry_date: form.expiry_date || null,
    }
    try {
      const saved = await api(isEdit ? `/products/${id}` : '/products', { method: isEdit ? 'PUT' : 'POST', body })
      // Data barang sudah tersimpan; foto menyusul. Bila gagal, cukup beri tahu (bisa diulang lewat Ubah Barang).
      let photoError = null
      try {
        if (photo) {
          const data = new FormData()
          data.append('image', photo.blob, 'foto.jpg')
          await api(`/products/${saved.id}/image`, { method: 'POST', body: data })
        } else if (removePhoto) {
          await api(`/products/${saved.id}/image`, { method: 'DELETE' })
        }
      } catch (err) {
        photoError = err.message
      }
      toast.success(isEdit ? 'Perubahan barang disimpan.' : `${saved.name} berhasil ditambahkan.`)
      if (photoError) toast.error(`Foto belum tersimpan: ${photoError}`)
      refreshNotif()
      navigate(`/barang/${saved.id}`, { replace: true })
    } catch (err) {
      setErrors(err.errors || {})
      toast.error(err.message)
      setSaving(false)
    }
  }

  if (loadError) {
    return (
      <>
        <PageHeader title="Ubah Barang" back />
        <ErrorState error={loadError} />
      </>
    )
  }
  if (isEdit && !product) return <PageLoader />

  return (
    <>
      <PageHeader title={isEdit ? 'Ubah Barang' : 'Tambah Barang'} back showBell={false} />
      <form onSubmit={submit} noValidate>
        <PageBody narrow>
          <div className="flex items-center gap-3 rounded-2xl bg-primary-50 p-4">
            <span className="flex size-9 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">1</span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Informasi Barang</p>
              <p className="text-xs text-slate-600">Lengkapi data barang di bawah ini.</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              className="md:col-span-2"
              label="Kode Barang / Barcode"
              placeholder="Scan atau ketik kode"
              autoCapitalize="characters"
              value={form.code}
              onChange={changeCode}
              onBlur={(e) => findName(e.target.value)}
              onKeyDown={(e) => {
                // Scanner USB/Bluetooth mengirim Enter: cari nama, jangan kirim form.
                if (e.key === 'Enter') {
                  e.preventDefault()
                  findName(e.currentTarget.value, true)
                }
              }}
              error={errors.code}
              hint={
                <button type="button" onClick={generateCode} className="inline-flex items-center gap-1 font-semibold text-primary-700">
                  <Sparkles className="size-3.5" /> Buat kode otomatis (barang tanpa barcode)
                </button>
              }
              suffix={
                <button
                  type="button"
                  onClick={() => setScanOpen(true)}
                  aria-label="Scan barcode"
                  className="flex size-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
                >
                  <ScanBarcode className="size-5" />
                </button>
              }
            />
            <Input
              className="md:col-span-2"
              label="Nama Barang"
              placeholder="Contoh: Susu UHT 1L"
              value={form.name}
              onChange={set('name')}
              error={errors.name}
              hint={<LookupHint lookup={lookup} onApply={() => {
                applyName(lookup.name)
                setLookup({ ...lookup, applied: true })
              }} />}
            />
            <PhotoField
              src={photo?.preview || (!removePhoto && productImageUrl(product?.image)) || null}
              source={photo?.source}
              loading={photoLoading}
              onUseOff={offPhoto && photo?.source !== 'off' ? () => setNewPhoto(offPhoto, 'off') : null}
              onPick={pickPhoto}
              onRemove={deletePhoto}
            />
            <div className="md:col-span-2">
              <Select label="Kategori" value={form.category_id} onChange={set('category_id')} error={errors.category_id}>
                <option value="">Tanpa kategori</option>
                {categories?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <button type="button" onClick={() => setCategoryModal(true)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-primary-700">
                <Plus className="size-3.5" /> Kategori baru
              </button>
            </div>
            <MoneyInput label="Harga Jual" placeholder="0" value={form.price} onChange={set('price')} error={errors.price} />
            <MoneyInput label="Harga Beli" optional placeholder="0" value={form.cost_price} onChange={set('cost_price')} error={errors.cost_price} hint="Untuk menghitung keuntungan." />
            {!isEdit && (
              <Input label="Stok Awal" inputMode="numeric" value={form.stock} onChange={setDigits('stock')} error={errors.stock} />
            )}
            <Input
              label="Batas Minimum Stok"
              inputMode="numeric"
              value={form.min_stock}
              onChange={setDigits('min_stock')}
              error={errors.min_stock}
              hint="Notifikasi muncul saat stok ≤ angka ini. Minimal 1."
            />
            <Input
              className={isEdit ? '' : 'md:col-span-2'}
              label="Tanggal Kedaluwarsa"
              optional
              type="date"
              value={form.expiry_date}
              onChange={set('expiry_date')}
              error={errors.expiry_date}
            />
          </div>

          <div className="mt-5 flex gap-3 rounded-xl bg-slate-100 p-3.5 text-sm text-slate-600">
            <Info className="mt-0.5 size-4 shrink-0" />
            {isEdit ? (
              <p>Stok tidak diubah di sini. Gunakan menu Barang Masuk untuk menambah stok, atau Sesuaikan Stok di Detail Barang.</p>
            ) : (
              <p>Data dapat diubah kembali melalui halaman Detail Barang.</p>
            )}
          </div>
          <StickyFooterSpacer />
        </PageBody>

        <StickyFooter>
          <Button type="submit" block size="lg" loading={saving}>
            Simpan
          </Button>
        </StickyFooter>
      </form>

      <BarcodeScanner
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        title="Scan Kode Barang"
        onDetected={(code) => {
          changeCode({ target: { value: code } })
          setScanOpen(false)
          findName(code, true)
        }}
      />

      <NewCategoryModal
        open={categoryModal}
        onClose={() => setCategoryModal(false)}
        onCreated={(c) => {
          setCategories((list) => [...(list || []), c].sort((a, b) => a.name.localeCompare(b.name)))
          setForm((f) => ({ ...f, category_id: String(c.id) }))
          setCategoryModal(false)
        }}
      />
    </>
  )
}

const SOURCE_LABEL = { katalog: 'katalog produk', off: 'Open Food Facts' }

/** Pratinjau foto barang + tombol pilih/ambil foto & hapus. */
function PhotoField({ src, source, loading, onUseOff, onPick, onRemove }) {
  const hint = loading ? (
    'Mengambil foto dari Open Food Facts…'
  ) : source === 'off' ? (
    'Foto diambil otomatis dari Open Food Facts. Ganti bila tidak sesuai.'
  ) : onUseOff ? (
    <span>
      Ada foto barang ini di Open Food Facts.{' '}
      <button type="button" onClick={onUseOff} className="font-semibold text-primary-700">
        Pakai foto Open Food Facts
      </button>
    </span>
  ) : src ? null : (
    'Belum ada foto. Ambil dengan kamera atau pilih dari galeri.'
  )
  return (
    <Field label="Foto Barang" optional hint={hint} className="md:col-span-2">
      <div className="flex items-center gap-4">
        <div className="relative">
          <ProductThumb src={src} className="size-24" />
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/70">
              <LoaderCircle className="size-6 animate-spin text-primary-600" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Android hanya membuka galeri bila tanpa `capture`, jadi kamera dibuat tombol sendiri (khusus layar sentuh). */}
          <FileButton icon={Camera} capture="environment" onChange={onPick} className="hidden pointer-coarse:inline-flex">
            Kamera
          </FileButton>
          <FileButton icon={Images} onChange={onPick}>
            <span className="pointer-coarse:hidden">{src ? 'Ganti Foto' : 'Pilih Foto'}</span>
            <span className="hidden pointer-coarse:inline">Galeri</span>
          </FileButton>
          {src && (
            <Button variant="ghost" icon={Trash2} onClick={onRemove} className="text-red-600 hover:bg-red-50">
              Hapus
            </Button>
          )}
        </div>
      </div>
    </Field>
  )
}

/** Status pencarian nama barang, tampil di bawah kolom Nama Barang. */
function LookupHint({ lookup, onApply }) {
  if (!lookup) return null
  switch (lookup.state) {
    case 'loading':
      return (
        <span className="inline-flex items-center gap-1.5">
          <LoaderCircle className="size-3.5 animate-spin" /> Mencari nama barang…
        </span>
      )
    case 'exists':
      return (
        <span className="font-medium text-amber-700">
          Barcode ini sudah terdaftar sebagai{' '}
          <Link to={`/barang/${lookup.product.id}`} className="font-semibold text-primary-700 underline">
            {lookup.product.name}
          </Link>
          . Gunakan Barang Masuk untuk menambah stoknya.
        </span>
      )
    case 'found':
      return lookup.applied ? (
        <span className="text-emerald-700">
          <Sparkles className="mr-1 inline size-3.5 align-[-2px]" />
          Nama diisi otomatis dari {SOURCE_LABEL[lookup.source]}. Periksa kembali sebelum menyimpan.
        </span>
      ) : (
        <span>
          Saran nama: <b className="text-slate-700">{lookup.name}</b>{' '}
          <button type="button" onClick={onApply} className="font-semibold text-primary-700">
            Pakai
          </button>
        </span>
      )
    case 'notfound':
      return 'Barcode tidak ada di katalog produk maupun Open Food Facts. Isi nama secara manual.'
    default:
      return 'Barcode tidak ada di katalog produk, dan Open Food Facts tidak bisa dihubungi. Isi nama secara manual.'
  }
}

/** Tombol berbentuk Button (varian soft) yang membuka pemilih file foto. */
function FileButton({ icon: Icon, capture, onChange, className = 'inline-flex', children }) {
  return (
    <label
      className={`${className} h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary-50 px-4 text-sm font-semibold text-primary-700 select-none hover:bg-primary-100 active:bg-primary-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-500`}
    >
      <Icon className="size-5 shrink-0" />
      {children}
      <input type="file" accept="image/*" capture={capture} onChange={onChange} className="sr-only" />
    </label>
  )
}

export function NewCategoryModal({ open, onClose, onCreated }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function save(e) {
    e.preventDefault()
    e.stopPropagation()
    setLoading(true)
    try {
      const c = await api('/categories', { method: 'POST', body: { name } })
      setName('')
      setError('')
      onCreated(c)
    } catch (err) {
      setError(err.errors?.name || err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Kategori Baru" size="sm">
      <form onSubmit={save} className="space-y-4">
        <Input label="Nama Kategori" placeholder="Contoh: Frozen Food" value={name} onChange={(e) => setName(e.target.value)} error={error} autoFocus />
        <Button type="submit" block loading={loading}>
          Simpan Kategori
        </Button>
      </form>
    </Modal>
  )
}
