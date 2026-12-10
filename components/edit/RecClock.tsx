'use client'

import { useEffect, useState } from 'react'
import { FPS, HOUR, tc } from '@/lib/edit/timecode'

/** Camera timecode: starts at 01:00:00:00 on mount and runs at 24 fps. */
export function RecClock() {
  const [code, setCode] = useState(tc(HOUR))

  useEffect(() => {
    const start = performance.now()
    const id = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000
      setCode(tc(HOUR + elapsed * FPS))
    }, 1000 / FPS)
    return () => window.clearInterval(id)
  }, [])

  return (
    <span className="hud__rec mono" role="img" aria-label="Recording">
      <i className="rec-dot" aria-hidden="true" />
      <span aria-hidden="true">{code}</span>
    </span>
  )
}
