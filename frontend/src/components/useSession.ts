import { useCallback, useEffect, useRef, useState } from 'react'
import { session } from '../api'

// Tracks the existing DJ cookie session. Re-checks when the tab regains focus.
export function useSession() {
  const [isDJ, setDJ] = useState(false)
  const [checked, setChecked] = useState(false)
  const version = useRef(0)

  const refresh = useCallback(async () => {
    const current = ++version.current
    const state = await session().catch(() => ({ authenticated: false }))
    if (current === version.current) {
      setDJ(state.authenticated)
      setChecked(true)
    }
  }, [])

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [refresh])

  return { isDJ, checked, refresh }
}
