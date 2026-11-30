import { Minus, Plus, ScanBarcode, Search, X } from 'lucide-react'
import { initials } from '../../lib/format'

export function QtyStepper({ value, onChange, min = 1, max = Infinity, size = 'md' }) {
  const btn = size === 'lg' ? 'size-12' : 'size-10'
  const clamp = (n) => Math.max(min, Math.min(max, n))
  return (
    <div className="inline-flex items-center overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
      <button
        type="button"
        aria-label="Kurangi"
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        className={`${btn} flex items-center justify-center text-slate-700 hover:bg-slate-200 disabled:text-slate-300`}
      >
        <Minus className="size-4" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label="Jumlah"
        value={value}
        onChange={(e) => {
          const n = parseInt(e.target.value.replace(/\D/g, ''), 10)
          onChange(Number.isNaN(n) ? min : clamp(n))
        }}
        onFocus={(e) => e.target.select()}
        className={`${size === 'lg' ? 'h-12 w-20' : 'h-10 w-12'} bg-white text-center font-semibold text-slate-900 focus:outline-none`}
      />
      <button
        type="button"
        aria-label="Tambah"
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        className={`${btn} flex items-center justify-center text-slate-700 hover:bg-slate-200 disabled:text-slate-300`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Cari…', onScan, onEnter, autoFocus, inputRef }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-400" />
      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault()
            onEnter(e.currentTarget.value.trim())
          }
        }}
        placeholder={placeholder}
        className="block h-12 w-full rounded-xl border border-slate-300 bg-white pr-24 pl-11 text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute inset-y-0 right-1 flex items-center">
        {value && (
          <button
            type="button"
            aria-label="Hapus pencarian"
            onClick={() => onChange('')}
            className="flex size-10 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
          >
            <X className="size-5" />
          </button>
        )}
        {onScan && (
          <button
            type="button"
            aria-label="Scan barcode"
            onClick={onScan}
            className="flex size-10 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <ScanBarcode className="size-5" />
          </button>
        )}
      </div>
    </div>
  )
}

export function Avatar({ name, size = 'md', className = '' }) {
  const s = { sm: 'size-9 text-xs', md: 'size-11 text-sm', lg: 'size-16 text-lg' }[size]
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-primary-100 font-bold text-primary-700 ${s} ${className}`}
    >
      {initials(name)}
    </span>
  )
}

export function Chip({ active, children, onClick, onRemove }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors ${
        active ? 'bg-primary-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-300 ring-inset hover:bg-slate-50'
      }`}
    >
      {children}
      {onRemove && <X className="-mr-1 size-4" onClick={(e) => (e.stopPropagation(), onRemove())} />}
    </button>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex rounded-xl bg-slate-100 p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={`h-10 flex-1 rounded-lg text-sm font-semibold transition-colors ${
            value === t.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
