'use client'

import { useEffect, useRef, useState } from 'react'
import { FPS, HOUR, tc } from '@/lib/edit/timecode'
import { lockScroll, scrollToY } from '@/lib/edit/useScroll'
import { LOADER_FLAG } from '@/app/loader-gate'
import './edit.css'
import './loader.css'

export const LEAD_MS = 1000
export const FLIP_FPS = 15
export const FLIP_N = 20
const TOTAL_MS = LEAD_MS + (FLIP_N / FLIP_FPS) * 1000
const REDUCED_HOLD_MS = 600
const LEAD_STEP_MS = LEAD_MS / 3

const pad2 = (n: number): string => String(n).padStart(2, '0')
const frameSrc = (i: number): string => `/images/edit/flipbook/${pad2(i + 1)}.jpg`

const prefersReduced = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

function shouldRun(): boolean {
  const forced = /[?&]loader=1(?:&|$)/.test(window.location.search)
  let seen = false
  try {
    seen = window.sessionStorage.getItem(LOADER_FLAG) === '1'
  } catch {
    seen = false
  }
  return forced || !seen
}

const IGNORED_KEYS = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock'])

/** Keys that skip the intro. Tab, bare modifiers and shortcut chords do not. */
function isSkipKey(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey) return false
  return !IGNORED_KEYS.has(e.key)
}

declare global {
  interface Window {
    __dhLoaderFailsafe?: number
  }
}

interface Props {
  onDone: () => void
}

/**
 * Projection leader (3-2-1), then a 20-frame dailies flipbook with burn-in
 * timecode, then a hard cut to the page. Once per session, skippable.
 * Homepage only: mount it inside the homepage, not the root layout.
 */
export function Loader({ onDone }: Props) {
  const [active, setActive] = useState(true)
  const [t, setT] = useState(0)
  const [reduced, setReduced] = useState(false)
  const finishRef = useRef<() => void>(() => {})
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])

  useEffect(() => {
    const root = document.documentElement

    if (!shouldRun()) {
      // Storage and URL are only readable after hydration, so the decision has to happen here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActive(false)
      onDoneRef.current()
      return
    }

    let finished = false
    let rafId = 0
    let holdId = 0
    const reduce = prefersReduced()
    setReduced(reduce)

    // The Loader owns removing is-loading from here on; stop the head fail-safe.
    window.clearTimeout(window.__dhLoaderFailsafe)
    root.classList.add('is-loading')
    lockScroll(true)
    const preload = Array.from({ length: FLIP_N }, (_, i) => {
      const im = new Image()
      im.src = frameSrc(i)
      return im
    })

    const finish = () => {
      if (finished) return
      finished = true
      cancelAnimationFrame(rafId)
      window.clearTimeout(holdId)
      window.removeEventListener('keydown', onKey)
      root.classList.remove('is-loading', 'is-dailies')
      try {
        window.sessionStorage.setItem(LOADER_FLAG, '1')
      } catch {
        /* storage blocked: loader may replay next visit, never break the page */
      }
      lockScroll(false)
      if (!window.location.hash) scrollToY(0, { immediate: true })
      setActive(false)
      onDoneRef.current()
    }
    finishRef.current = finish
    const onKey = (e: KeyboardEvent) => {
      if (isSkipKey(e)) finish()
    }
    window.addEventListener('keydown', onKey)

    if (reduce) {
      root.classList.add('is-dailies')
      setT(TOTAL_MS)
      holdId = window.setTimeout(finish, REDUCED_HOLD_MS)
    } else {
      const t0 = performance.now()
      const step = () => {
        const elapsed = performance.now() - t0
        if (elapsed >= TOTAL_MS) {
          finish()
          return
        }
        if (elapsed >= LEAD_MS) root.classList.add('is-dailies')
        setT(elapsed)
        rafId = requestAnimationFrame(step)
      }
      rafId = requestAnimationFrame(step)
    }

    return () => {
      const wasRunning = !finished
      finished = true
      cancelAnimationFrame(rafId)
      window.clearTimeout(holdId)
      window.removeEventListener('keydown', onKey)
      if (wasRunning) {
        root.classList.remove('is-loading', 'is-dailies')
        lockScroll(false)
      }
      preload.length = 0
    }
  }, [])

  if (!active) return null

  const inLead = t < LEAD_MS
  const count = Math.max(1, 3 - Math.floor(t / LEAD_STEP_MS))
  const sweep = ((t % LEAD_STEP_MS) / LEAD_STEP_MS) * 360
  const flipI = reduced
    ? FLIP_N - 1
    : Math.min(FLIP_N - 1, Math.max(0, Math.floor(((t - LEAD_MS) / 1000) * FLIP_FPS)))
  const burn = tc(HOUR + 3 * FPS + (Math.max(0, t - LEAD_MS) / 1000) * FPS)
  const leadTc = tc((t / 1000) * FPS)

  return (
    <div className="loader" id="loader" onClick={() => finishRef.current()}>
      <div className="loader__bar loader__bar--top">
        <span className="mono" aria-hidden="true">projection leader · dh_home_v27</span>
        <button
          type="button"
          className="loader__skip"
          data-cursor="skip"
          onClick={(e) => {
            e.stopPropagation()
            finishRef.current()
          }}
        >
          Skip intro <kbd aria-hidden="true">esc</kbd>
        </button>
      </div>
      <div className="loader__frame weave" aria-hidden="true">
        <div className="leader">
          <div className="leader__dial" style={{ '--sweep': `${inLead ? sweep : 0}deg` } as React.CSSProperties}>
            <div className="leader__sweep" />
            <svg className="leader__rings" viewBox="0 0 400 400" aria-hidden="true">
              <circle cx="200" cy="200" r="186" />
              <circle cx="200" cy="200" r="150" />
              <line x1="200" y1="0" x2="200" y2="400" />
              <line x1="0" y1="200" x2="400" y2="200" />
            </svg>
            <span className="leader__num">{count}</span>
          </div>
        </div>
        <div className="dailies">
          <div className="dailies__plate">
            {/* Decorative flipbook frame; instant swaps, so a plain img is used over next/image. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="dailies__img" alt="" src={frameSrc(flipI)} />
          </div>
          <span className="burn burn--tl mono">dailies · December 7, 2025</span>
          <span className="burn burn--tr mono">a001_c{pad2(flipI + 1).padStart(3, '0')} · ungraded</span>
          <span className="burn burn--bc mono" data-testid="burn-tc">{burn}</span>
        </div>
      </div>
      <div className="loader__bar loader__bar--bot" aria-hidden="true">
        <span className="mono loader__count">{leadTc}</span>
        <span className="mono">24 fps</span>
      </div>
    </div>
  )
}
