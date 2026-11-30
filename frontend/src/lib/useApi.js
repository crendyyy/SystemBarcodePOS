import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'

/**
 * Ambil data GET dan muat ulang otomatis saat path/params berubah.
 * Gunakan `path = null` untuk menunda request.
 */
export function useApi(path, params) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(Boolean(path))
  const [version, setVersion] = useState(0)
  const key = path ? path + JSON.stringify(params || {}) : null
  const paramsRef = useRef(params)
  paramsRef.current = params

  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    api(path, { params: paramsRef.current, signal: controller.signal })
      .then((result) => {
        setData(result)
        setLoading(false)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setError(err)
        setLoading(false)
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { data, setData, error, loading, reload }
}

/** Nilai yang baru berubah setelah `delay` ms tanpa perubahan. */
export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}
