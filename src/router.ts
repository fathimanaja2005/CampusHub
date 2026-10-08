import { useEffect, useState } from 'react'

function normalizeHash(): string {
  const h = window.location.hash.replace(/^#/, '')
  return h === '' ? '/' : h
}

/** Minimal hash router — keeps the app deployable as a static bundle. */
export function useHashRoute(): string {
  const [route, setRoute] = useState(normalizeHash)
  useEffect(() => {
    const onHash = () => setRoute(normalizeHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  return route
}
