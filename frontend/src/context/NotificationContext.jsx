import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { api } from '../lib/api'

const NotificationContext = createContext({ count: 0, refresh: () => {} })

/** Jumlah notifikasi (stok & kedaluwarsa) untuk badge lonceng. */
export function NotificationProvider({ children }) {
  const [count, setCount] = useState(0)
  const lastFetch = useRef(0)
  const location = useLocation()

  const refresh = useCallback(() => {
    lastFetch.current = Date.now()
    api('/notifications')
      .then((d) => setCount(d.count))
      .catch(() => {})
  }, [])

  // Perbarui saat pindah halaman, paling sering tiap 30 detik.
  useEffect(() => {
    if (Date.now() - lastFetch.current > 30000) refresh()
  }, [location.pathname, refresh])

  return <NotificationContext.Provider value={{ count, refresh }}>{children}</NotificationContext.Provider>
}

export function useNotifications() {
  return useContext(NotificationContext)
}
