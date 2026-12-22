import { useSyncExternalStore } from 'react'

// A minimal History API router: three routes do not need a routing library.

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

export function navigate(to: string) {
  if (to !== window.location.pathname) window.history.pushState(null, '', to)
  listeners.forEach((listener) => listener())
  window.scrollTo(0, 0)
}

export function usePath() {
  return useSyncExternalStore(subscribe, () => window.location.pathname)
}
