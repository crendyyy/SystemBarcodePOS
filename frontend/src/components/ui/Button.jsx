import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'

const VARIANTS = {
  primary: 'bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 disabled:bg-primary-300',
  secondary:
    'bg-white text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50 active:bg-slate-100 disabled:text-slate-400',
  soft: 'bg-primary-50 text-primary-700 hover:bg-primary-100 active:bg-primary-200 disabled:opacity-50',
  danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 disabled:bg-red-300',
  'danger-outline': 'bg-white text-red-600 ring-1 ring-inset ring-red-200 hover:bg-red-50 active:bg-red-100',
  ghost: 'text-slate-700 hover:bg-slate-100 active:bg-slate-200 disabled:text-slate-400',
}

const SIZES = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-13 px-5 text-base gap-2 rounded-xl',
}

export function buttonClass({ variant = 'primary', size = 'md', block = false, className = '' } = {}) {
  return `inline-flex items-center justify-center font-semibold transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 ${VARIANTS[variant]} ${SIZES[size]} ${block ? 'w-full' : ''} ${className}`
}

export default function Button({
  variant,
  size,
  block,
  loading = false,
  icon: Icon,
  className,
  children,
  disabled,
  type = 'button',
  to,
  ...props
}) {
  const content = (
    <>
      {loading ? <LoaderCircle className="size-5 animate-spin" /> : Icon && <Icon className="size-5 shrink-0" />}
      {children}
    </>
  )
  const cls = buttonClass({ variant, size, block, className })
  if (to) {
    return (
      <Link to={to} className={cls} {...props}>
        {content}
      </Link>
    )
  }
  return (
    <button type={type} className={cls} disabled={disabled || loading} {...props}>
      {content}
    </button>
  )
}

export function IconButton({ icon: Icon, label, className = '', badge, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`relative inline-flex size-11 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200 ${className}`}
      {...props}
    >
      <Icon className="size-5" />
      {badge ? (
        <span className="absolute top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] leading-5 font-bold text-white">
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
    </button>
  )
}
