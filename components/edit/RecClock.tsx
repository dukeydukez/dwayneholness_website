'use client'

import { useEffect, useRef } from 'react'
import { FPS, HOUR, tc } from '@/lib/edit/timecode'

const START = tc(HOUR)

/**
 * Camera timecode: starts at 01:00:00:00 on mount and runs at 24 fps.
 * Writes textContent through a ref so the ticking clock never re-renders React.
 */
export function RecClock() {
  const codeRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const start = performance.now()
    let last = START
    const id = window.setInterval(() => {
      const el = codeRef.current
      if (!el) return
      const next = tc(HOUR + ((performance.now() - start) / 1000) * FPS)
      if (next !== last) {
        last = next
        el.textContent = next
      }
    }, 1000 / FPS)
    return () => window.clearInterval(id)
  }, [])

  return (
    <span className="hud__rec mono" role="img" aria-label="Recording">
      <i className="rec-dot" aria-hidden="true" />
      <span ref={codeRef} aria-hidden="true">{START}</span>
    </span>
  )
}
