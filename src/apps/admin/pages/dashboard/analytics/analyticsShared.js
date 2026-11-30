import { useEffect, useState } from 'react'

// Validated (dark surface #0f172a): orange ↔ blue pass CVD and contrast checks.
export const CHART_COLORS = { primary: '#e8622c', secondary: '#5b8def' }

export const formatCount = (n) => Number(n || 0).toLocaleString('en-US')

/**
 * Runs `loader` whenever `key` changes. While a new request is in flight the
 * previous data stays visible (loading = true) so charts don't flash empty.
 */
export function useAsync(loader, key) {
  const [state, setState] = useState({ key: null, data: null, error: null })
  useEffect(() => {
    let alive = true
    loader()
      .then((data) => { if (alive) setState({ key, data, error: null }) })
      .catch((error) => { if (alive) setState((prev) => ({ key, data: prev.data, error })) })
    return () => { alive = false }
    // `loader` is recreated every render; `key` captures everything it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  const settled = state.key === key
  return { data: state.data, error: settled ? state.error : null, loading: !settled }
}
