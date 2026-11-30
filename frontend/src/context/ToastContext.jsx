import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const STYLES = {
  success: { icon: CircleCheck, className: 'bg-emerald-600 text-white' },
  error: { icon: CircleAlert, className: 'bg-red-600 text-white' },
  info: { icon: Info, className: 'bg-slate-900 text-white' },
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const show = useCallback(
    (type, message, duration = 3000) => {
      const id = ++idRef.current
      // Maksimal 2 toast agar tidak menutupi layar saat scan beruntun.
      setToasts((list) => [...list.slice(-1), { id, type, message }])
      setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )

  const toast = useMemo(
    () => ({
      success: (msg) => show('success', msg, 2200),
      error: (msg) => show('error', msg, 4500),
      info: (msg) => show('info', msg),
    }),
    [show],
  )

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-100 flex flex-col items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),1rem)] print:hidden"
      >
        {toasts.map((t) => {
          const { icon: Icon, className } = STYLES[t.type]
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${className}`}
            >
              <Icon className="mt-0.5 size-5 shrink-0" />
              <span className="flex-1">{t.message}</span>
              <button onClick={() => dismiss(t.id)} aria-label="Tutup" className="-m-1 p-1 opacity-80 hover:opacity-100">
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
