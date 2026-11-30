import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import Button from './Button'

/**
 * Bottom sheet di HP, dialog di tengah layar pada tablet/desktop.
 */
export default function Modal({ open, onClose, title, children, footer, size = 'md', dismissible = true }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && dismissible && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose, dismissible])

  if (!open) return null
  const width = { sm: 'md:max-w-sm', md: 'md:max-w-lg', lg: 'md:max-w-2xl' }[size]

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6 print:hidden">
      <div className="absolute inset-0 bg-slate-900/50" onClick={() => dismissible && onClose?.()} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className={`relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white shadow-xl md:rounded-2xl ${width}`}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-slate-200 md:hidden" />
        {title && (
          <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3 pb-2 md:pt-5">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {dismissible && (
              <button
                onClick={onClose}
                aria-label="Tutup"
                className="-mr-2 flex size-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="shrink-0 border-t border-slate-100 px-5 pt-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] md:pb-5">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  icon: Icon,
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  tone = 'primary',
  loading = false,
  children,
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      size="sm"
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="pt-4 text-center">
        {Icon && (
          <div
            className={`mx-auto mb-4 flex size-14 items-center justify-center rounded-full ${
              tone === 'danger' ? 'bg-red-50 text-red-600' : 'bg-primary-50 text-primary-600'
            }`}
          >
            <Icon className="size-7" />
          </div>
        )}
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {message && <p className="mt-1.5 text-sm text-slate-500">{message}</p>}
      </div>
      {children}
    </Modal>
  )
}
