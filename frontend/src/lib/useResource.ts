import { useCallback, useEffect, useState } from 'react'
import { api, message } from './api'
export function useResource<T>(path: string) {
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>({
    data: null,
    error: '',
    loading: true,
  })
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision((v) => v + 1), [])
  useEffect(() => {
    const controller = new AbortController()
    api<T>(path, { signal: controller.signal })
      .then((data) => setState({ data, error: '', loading: false }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ data: null, error: message(error), loading: false })
      })
    return () => controller.abort()
  }, [path, revision])
  return { ...state, reload }
}
