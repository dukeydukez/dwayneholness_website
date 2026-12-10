'use client'

import { useCallback, useEffect, useRef } from 'react'
import { scrollToY } from '@/lib/edit/useScroll'
import { Loader } from './Loader'

/** px of drift from where we seated the page that counts as the visitor scrolling. */
const MOVED_PX = 2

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

/** Seat the page on the hash target. Returns the y used, or null when there is nothing to seat. */
function seat(): number | null {
  const el = hashTarget(window.location.hash)
  if (!el) return null
  const y = el.offsetTop
  scrollToY(y, { immediate: true })
  return y
}

/**
 * Mounts the Loader with an idempotent onDone. It fires on every visit (the
 * Loader calls it straight away when it is skipped) and twice under
 * StrictMode, so all it does is: after the first measure pass has sized the
 * sections, re-seat a deep link (`/#sc-stage`) on its section, then once more
 * after web fonts settle if the visitor has not scrolled. Never scrolls to
 * top; a pending re-seat is replaced, not stacked.
 */
export function HomeLoader() {
  const raf = useRef(0)
  const run = useRef(0)

  const onDone = useCallback(() => {
    const id = ++run.current
    cancelAnimationFrame(raf.current)
    // Wait one frame: the scroll engine measures (Selects sets its height) on mount.
    raf.current = requestAnimationFrame(() => {
      const seated = seat()
      if (seated === null || !document.fonts?.ready) return
      document.fonts.ready.then(() => {
        if (id !== run.current) return
        // The engine re-measures on fonts.ready in its next frame; re-seat after that.
        raf.current = requestAnimationFrame(() => {
          if (id !== run.current || Math.abs(window.scrollY - seated) > MOVED_PX) return
          seat()
        })
      })
    })
  }, [])

  useEffect(
    () => () => {
      run.current += 1
      cancelAnimationFrame(raf.current)
    },
    [],
  )

  return <Loader onDone={onDone} />
}
