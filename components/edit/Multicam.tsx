'use client'

import { useEffect, useRef, useState } from 'react'
import { ANGLES, CLICK_HOLD_MS, CUT_MS, HOVER_HOLD_MS } from '@/lib/edit/stage'

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const now = (): number => Date.now()

/** Program monitor plus six angle buttons. Auto-cuts while in view; hover, focus or click holds the cut. */
export function Multicam() {
  const [live, setLive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const holdUntil = useRef(0)
  const inView = useRef(false)
  const liveRef = useRef(0)

  const cut = (i: number) => {
    liveRef.current = i
    setLive(i)
  }
  const hold = (i: number, ms: number) => {
    holdUntil.current = now() + ms
    cut(i)
  }

  useEffect(() => {
    const el = root.current
    if (!el) return
    let io: IntersectionObserver | undefined
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          const last = entries[entries.length - 1]
          if (last) inView.current = last.isIntersecting
        },
        { threshold: 0.3 },
      )
      io.observe(el)
    }
    let timer: ReturnType<typeof setInterval> | undefined
    if (!prefersReducedMotion()) {
      timer = setInterval(() => {
        if (inView.current && now() >= holdUntil.current) cut((liveRef.current + 1) % ANGLES.length)
      }, CUT_MS)
    }
    return () => {
      io?.disconnect()
      if (timer) clearInterval(timer)
    }
  }, [])

  const a = ANGLES[live]
  return (
    <div ref={root} className="multicam">
      <figure className="pgm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="pgm__img" src={a.src} alt={`Dwayne Holness on stage, ${a.cap}`} width={a.w} height={a.h} decoding="async" />
        <span className="pgm__tag mono">
          <i className="rec-dot" aria-hidden="true" />
          pgm
        </span>
        <figcaption className="pgm__cap mono">
          <span>cam {a.id}</span> · <span>{a.cap}</span>
        </figcaption>
      </figure>
      <ul className="angles" role="list">
        {ANGLES.map((g, i) => (
          <li key={g.id}>
            <button
              type="button"
              className={`angle${i === live ? ' is-live' : ''}`}
              aria-pressed={i === live}
              aria-label={`Cut to camera ${g.id}, ${g.cap}`}
              data-cursor="cut"
              onMouseEnter={() => hold(i, HOVER_HOLD_MS)}
              onFocus={() => hold(i, HOVER_HOLD_MS)}
              onClick={() => hold(i, CLICK_HOLD_MS)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.src} alt="" width={g.w} height={g.h} loading="lazy" decoding="async" />
              <span className="mono" aria-hidden="true">{g.id}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="multicam__hint mono">hover an angle to cut it live</p>
    </div>
  )
}
