'use client'

import { useCallback, useEffect, useRef } from 'react'
import { scrollToY } from '@/lib/edit/useScroll'
import { Loader } from './Loader'

/** Element a `#hash` points at, or null for no/unknown hash. */
export function hashTarget(hash: string): HTMLElement | null {
  const id = hash.startsWith('#') ? hash.slice(1) : hash
  if (!id) return null
  try {
    return document.getElementById(decodeURIComponent(id))
  } catch {
    return null
  }
}

/**
 * Mounts the Loader with an idempotent onDone. It fires on every visit (the
 * Loader calls it straight away when it is skipped) and twice under
 * StrictMode, so all it does is: after the first measure pass has sized the
 * sections, re-seat a deep link (`/#sc-stage`) on its section. Never scrolls
 * to top; a pending re-seat is replaced, not stacked.
 */
export function HomeLoader() {
  const raf = useRef(0)

  const onDone = useCallback(() => {
    cancelAnimationFrame(raf.current)
    // Wait one frame: the scroll engine measures (Selects sets its height) on mount.
    raf.current = requestAnimationFrame(() => {
      const el = hashTarget(window.location.hash)
      if (el) scrollToY(el.offsetTop, { immediate: true })
    })
  }, [])

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  return <Loader onDone={onDone} />
}
