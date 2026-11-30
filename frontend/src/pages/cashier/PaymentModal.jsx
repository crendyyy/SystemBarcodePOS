import { useEffect, useMemo, useState } from 'react'
import { Banknote, Landmark, QrCode } from 'lucide-react'
import { api } from '../../lib/api'
import { number, rupiah } from '../../lib/format'
import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import { MoneyInput } from '../../components/ui/Field'

const METHODS = [
  { value: 'tunai', label: 'Tunai', icon: Banknote },
  { value: 'qris', label: 'QRIS', icon: QrCode },
  { value: 'transfer', label: 'Transfer', icon: Landmark },
]

/** Pecahan uang yang wajar di atas total, untuk tombol cepat. */
function cashSuggestions(total) {
  const steps = [5000, 10000, 20000, 50000, 100000]
  const set = new Set()
  steps.forEach((s) => {
    const v = Math.ceil(total / s) * s
    if (v > total) set.add(v)
  })
  return [...set].sort((a, b) => a - b).slice(0, 3)
}

export default function PaymentModal({ open, onClose, cart, total, onPaid }) {
  const [method, setMethod] = useState('tunai')
  const [paid, setPaid] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setMethod('tunai')
      setPaid('')
      setError('')
    }
  }, [open])

  const suggestions = useMemo(() => cashSuggestions(total), [total])
  const paidNum = paid === '' ? 0 : Number(paid)
  const change = paidNum - total
  const canPay = method !== 'tunai' || paidNum >= total

  async function pay() {
    setLoading(true)
    setError('')
    try {
      const sale = await api('/sales', {
        method: 'POST',
        body: {
          items: cart.map((i) => ({ product_id: i.id, qty: i.qty })),
          payment_method: method,
          paid_amount: method === 'tunai' ? paidNum : total,
        },
      })
      onPaid(sale)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title="Pembayaran"
      footer={
        <Button block size="lg" onClick={pay} loading={loading} disabled={!canPay}>
          {method === 'tunai' ? 'Bayar & Simpan' : `Konfirmasi ${METHODS.find((m) => m.value === method).label} Diterima`}
        </Button>
      }
    >
      <div className="rounded-2xl bg-slate-50 p-4 text-center">
        <p className="text-sm text-slate-500">Total Belanja ({number(cart.reduce((s, i) => s + i.qty, 0))} item)</p>
        <p className="mt-1 text-4xl font-bold text-slate-900">{rupiah(total)}</p>
      </div>

      <p className="mt-5 mb-2 text-sm font-semibold text-slate-800">Metode Pembayaran</p>
      <div className="grid grid-cols-3 gap-2">
        {METHODS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => setMethod(value)}
            className={`flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-sm font-semibold ring-1 ring-inset ${
              method === value ? 'bg-primary-50 text-primary-700 ring-2 ring-primary-600' : 'bg-white text-slate-700 ring-slate-300'
            }`}
          >
            <Icon className="size-5" />
            {label}
          </button>
        ))}
      </div>

      {method === 'tunai' ? (
        <div className="mt-5">
          <MoneyInput label="Uang Diterima" placeholder="0" value={paid} onChange={setPaid} autoFocus />
          <div className="mt-2 flex flex-wrap gap-2">
            <QuickCash onClick={() => setPaid(total)}>Uang pas</QuickCash>
            {suggestions.map((v) => (
              <QuickCash key={v} onClick={() => setPaid(v)}>
                {rupiah(v)}
              </QuickCash>
            ))}
          </div>
          <div
            className={`mt-4 flex items-center justify-between rounded-xl p-4 ${
              paid === '' ? 'bg-slate-50' : change >= 0 ? 'bg-emerald-50' : 'bg-red-50'
            }`}
          >
            <span className="text-sm font-semibold text-slate-700">{change >= 0 || paid === '' ? 'Kembalian' : 'Kurang'}</span>
            <span className={`text-2xl font-bold ${paid === '' ? 'text-slate-400' : change >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
              {paid === '' ? '-' : rupiah(Math.abs(change))}
            </span>
          </div>
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          Pastikan pembayaran {method === 'qris' ? 'QRIS' : 'transfer'} sebesar <b>{rupiah(total)}</b> sudah masuk sebelum menekan
          tombol konfirmasi.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </Modal>
  )
}

function QuickCash({ children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-10 rounded-lg bg-white px-3.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50 active:bg-slate-100"
    >
      {children}
    </button>
  )
}
