import { useId, useState } from 'react'
import { ChevronDown, Eye, EyeOff } from 'lucide-react'

const inputBase =
  'block w-full rounded-xl border bg-white px-3.5 text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-4 disabled:bg-slate-100 disabled:text-slate-500'

export function inputClass(error) {
  return `${inputBase} ${
    error
      ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
      : 'border-slate-300 focus:border-primary-500 focus:ring-primary-100'
  }`
}

/** Label + kontrol + pesan bantuan/error. */
export function Field({ label, optional, hint, error, children, className = '', id }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-800">
          {label}
          {optional && <span className="ml-1 font-normal text-slate-400">(opsional)</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  )
}

export function Input({ label, optional, hint, error, className, inputClassName = '', suffix, prefix, ...props }) {
  const id = useId()
  return (
    <Field label={label} optional={optional} hint={hint} error={error} className={className} id={id}>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-500">{prefix}</span>
        )}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          className={`${inputClass(error)} h-12 ${prefix ? 'pl-11' : ''} ${suffix ? 'pr-12' : ''} ${inputClassName}`}
          {...props}
        />
        {suffix && <div className="absolute inset-y-0 right-1 flex items-center">{suffix}</div>}
      </div>
    </Field>
  )
}

export function Textarea({ label, optional, hint, error, className, rows = 3, ...props }) {
  const id = useId()
  return (
    <Field label={label} optional={optional} hint={hint} error={error} className={className} id={id}>
      <textarea id={id} rows={rows} aria-invalid={Boolean(error)} className={`${inputClass(error)} py-3`} {...props} />
    </Field>
  )
}

export function Select({ label, optional, hint, error, className, children, ...props }) {
  const id = useId()
  return (
    <Field label={label} optional={optional} hint={hint} error={error} className={className} id={id}>
      <div className="relative">
        <select id={id} aria-invalid={Boolean(error)} className={`${inputClass(error)} h-12 appearance-none pr-10`} {...props}>
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-slate-500" />
      </div>
    </Field>
  )
}

export function PasswordInput(props) {
  const [visible, setVisible] = useState(false)
  return (
    <Input
      type={visible ? 'text' : 'password'}
      autoComplete="current-password"
      suffix={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
          className="flex size-10 items-center justify-center rounded-lg text-slate-500 hover:text-slate-800"
        >
          {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      }
      {...props}
    />
  )
}

/** Input nominal rupiah. `value` berupa angka (atau ''), tampil "18.500". */
export function MoneyInput({ value, onChange, ...props }) {
  const display = value === '' || value === null || value === undefined ? '' : Number(value).toLocaleString('id-ID')
  return (
    <Input
      inputMode="numeric"
      prefix={<span className="text-sm font-semibold">Rp</span>}
      value={display}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 12)
        onChange(digits === '' ? '' : Number(digits))
      }}
      {...props}
    />
  )
}

export function Checkbox({ checked, onChange, children, error }) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 rounded border-slate-300 accent-primary-600"
        />
        <span>{children}</span>
      </label>
      {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
    </div>
  )
}
