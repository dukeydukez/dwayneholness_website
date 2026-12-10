'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useMeasure, useScrollFrame, scrollToY, scrollToEl } from '@/lib/edit/useScroll'
import { seqTc } from '@/lib/edit/timecode'
import { nextSpeed, stepShuttle } from '@/lib/edit/shuttle'
import type { ShuttleKey } from '@/lib/edit/shuttle'
import './timeline.css'

const DRAG_PX = 4
const ACTIVE_PROBE = 0.35
const COARSE_QUERY = '(pointer: coarse)'
/** px of drift between where the shuttle put the page and where it is: someone else moved it. */
const SHUTTLE_YIELD_PX = 2

interface Clip {
  label: string
  left: number
  width: number
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

const isTypingTarget = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement &&
  (t.isContentEditable ||
    /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) ||
    t.closest('[contenteditable]:not([contenteditable="false"])') !== null)

const isShuttleKey = (k: string): k is ShuttleKey => k === 'j' || k === 'k' || k === 'l'

function subscribeCoarse(cb: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const mql = window.matchMedia(COARSE_QUERY)
  mql.addEventListener?.('change', cb)
  return () => mql.removeEventListener?.('change', cb)
}
const coarseSnapshot = (): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia(COARSE_QUERY).matches

/** Bottom-bar nav: one clip per section, a scroll-driven playhead, drag-scrub and J/K/L shuttle. */
export function Timeline() {
  const [clips, setClips] = useState<readonly Clip[]>([])
  const coarse = useSyncExternalStore(subscribeCoarse, coarseSnapshot, () => false)

  const navRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const clipsRef = useRef<HTMLDivElement>(null)
  const playheadRef = useRef<HTMLDivElement>(null)
  const seqRef = useRef<HTMLSpanElement>(null)
  const readoutRef = useRef<HTMLSpanElement>(null)

  const sections = useRef<HTMLElement[]>([])
  const geo = useRef({ tops: [] as number[], max: 1 })
  const lastActive = useRef(-1)
  const lastSeq = useRef('')
  const drag = useRef<{ id: number; x: number; dragging: boolean } | null>(null)
  const suppressClick = useRef(false)
  const suppressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shuttle = useRef({ speed: 0, last: 0, pos: 0, y: 0 })

  const showShuttle = (): void => {
    const { speed } = shuttle.current
    if (readoutRef.current) {
      readoutRef.current.textContent = speed === 0 ? '' : `${speed > 0 ? '▶' : '◀'} ${Math.abs(speed)}x`
    }
    navRef.current?.classList.toggle('is-shuttling', speed !== 0)
  }

  const stopShuttle = (): void => {
    if (shuttle.current.speed === 0) return
    shuttle.current.speed = 0
    showShuttle()
  }

  const jumpTo = (y: number): void => scrollToY(clamp(y, 0, geo.current.max), { immediate: true })

  const yAt = (clientX: number): number => {
    const r = clipsRef.current?.getBoundingClientRect()
    if (!r || r.width <= 0) return 0
    return clamp((clientX - r.left) / r.width, 0, 1) * geo.current.max
  }

  useMeasure(() => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const els = Array.from(document.querySelectorAll<HTMLElement>('main > section[data-clip]'))
    const tops = els.map((s) => s.offsetTop)
    sections.current = els
    geo.current = { tops, max }
    lastActive.current = -1
    document.querySelectorAll<HTMLElement>('[data-tc-of]').forEach((el) => {
      const target = document.getElementById(el.getAttribute('data-tc-of') ?? '')
      if (target) el.textContent = seqTc(Math.min(target.offsetTop, max))
    })
    setClips(
      els.map((s, i) => {
        const start = Math.min(tops[i] / max, 1)
        const end = i < els.length - 1 ? Math.min(tops[i + 1] / max, 1) : 1
        return { label: s.getAttribute('data-clip') ?? '', left: start * 100, width: Math.max(0, end - start) * 100 }
      }),
    )
  })

  // New clip buttons start unmarked; re-apply the active state on the next frame.
  useEffect(() => {
    lastActive.current = -1
  }, [clips])

  useScrollFrame(({ y, vh, max }) => {
    const sh = shuttle.current
    sh.y = y
    if (sh.speed !== 0) {
      const now = performance.now()
      const first = sh.last === 0
      const dt = first ? 0 : (now - sh.last) / 1000
      sh.last = now
      if (first) {
        sh.pos = y
      } else if (Math.abs(y - sh.pos) > SHUTTLE_YIELD_PX) {
        // Anchor link, PageDown/End, scrollbar drag or a clip jump moved the page: yield to it.
        stopShuttle()
      } else if (dt > 0) {
        const next = stepShuttle(sh.pos, sh.speed, dt, max)
        sh.pos = next.y
        scrollToY(next.y, { immediate: true })
        if (next.speed === 0) stopShuttle()
      }
    }
    const p = clamp(y / max, 0, 1)
    if (playheadRef.current && clipsRef.current) {
      playheadRef.current.style.transform = `translate3d(${p * clipsRef.current.offsetWidth}px,0,0)`
    }
    const probe = y + vh * ACTIVE_PROBE
    let active = 0
    geo.current.tops.forEach((top, k) => {
      if (probe >= top) active = k
    })
    if (active !== lastActive.current && clipsRef.current) {
      Array.from(clipsRef.current.children).forEach((c, j) => {
        c.classList.toggle('is-active', j === active)
        if (j === active) c.setAttribute('aria-current', 'true')
        else c.removeAttribute('aria-current')
      })
      lastActive.current = active
    }
    const seq = seqTc(y)
    if (seq !== lastSeq.current && seqRef.current) {
      seqRef.current.textContent = seq
      lastSeq.current = seq
    }
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return
      if (document.documentElement.classList.contains('is-loading')) return
      const k = e.key?.toLowerCase() ?? ''
      if (!isShuttleKey(k)) return
      const sh = shuttle.current
      const was = sh.speed
      sh.speed = nextSpeed(sh.speed, k)
      if (was === 0 && sh.speed !== 0) {
        sh.pos = sh.y
        sh.last = 0
      }
      showShuttle()
    }
    const onUserScroll = (): void => stopShuttle()
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onUserScroll, { passive: true })
    window.addEventListener('touchstart', onUserScroll, { passive: true })
    const track = trackRef.current
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onUserScroll)
      window.removeEventListener('touchstart', onUserScroll)
      if (suppressTimer.current) clearTimeout(suppressTimer.current)
      const d = drag.current
      if (d?.dragging && track?.hasPointerCapture?.(d.id)) track.releasePointerCapture(d.id)
    }
    // Handlers read refs only; bind once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    drag.current = { id: e.pointerId, x: e.clientX, dragging: false }
    stopShuttle()
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    if (e.buttons === 0) {
      // Released outside the track without a pointerup reaching us: drop the stale press.
      e.currentTarget.classList.remove('is-scrubbing')
      drag.current = null
      return
    }
    if (!d.dragging && Math.abs(e.clientX - d.x) > DRAG_PX) {
      d.dragging = true
      e.currentTarget.setPointerCapture?.(e.pointerId)
      e.currentTarget.classList.add('is-scrubbing')
    }
    if (d.dragging) jumpTo(yAt(e.clientX))
  }

  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const track = e.currentTarget
    if (d.dragging) {
      suppressClick.current = true
      if (suppressTimer.current) clearTimeout(suppressTimer.current)
      suppressTimer.current = setTimeout(() => {
        suppressClick.current = false
      }, 0)
      track.classList.remove('is-scrubbing')
      if (track.hasPointerCapture?.(e.pointerId)) track.releasePointerCapture(e.pointerId)
    } else if (e.type === 'pointerup' && !(e.target instanceof Element && e.target.closest('.tclip'))) {
      jumpTo(yAt(e.clientX))
    }
    drag.current = null
  }

  const onLostCapture = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (drag.current?.id !== e.pointerId) return
    e.currentTarget.classList.remove('is-scrubbing')
    drag.current = null
  }

  const onClipClick = (i: number): void => {
    stopShuttle()
    if (suppressClick.current) return
    const s = sections.current[i]
    if (s) scrollToEl(s)
  }

  return (
    <nav ref={navRef} className="timeline" aria-label="Sections">
      <div className="timeline__tc mono">
        <span ref={seqRef}>01:00:00:00</span>
      </div>
      <div
        ref={trackRef}
        className="timeline__track"
        title="Drag to scrub the page"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onLostCapture}
      >
        <div className="timeline__ruler" aria-hidden="true" />
        <div ref={clipsRef} className="timeline__clips">
          {clips.map((c, i) => (
            <button
              key={`${i}-${c.label}`}
              type="button"
              className="tclip"
              aria-label={`Go to ${c.label}`}
              data-cursor="cut"
              style={{ left: `${c.left}%`, width: `${c.width}%` }}
              onClick={() => onClipClick(i)}
            >
              <span className="tclip__label">{c.label}</span>
              <span className="tclip__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            </button>
          ))}
        </div>
        <div ref={playheadRef} className="playhead" aria-hidden="true">
          <i />
        </div>
      </div>
      <div className="timeline__meta mono">
        <span ref={readoutRef} className="timeline__shuttle" aria-live="polite" />
        {coarse ? null : (
          <span className="timeline__keys">
            <kbd>j</kbd>
            <kbd>k</kbd>
            <kbd>l</kbd> shuttle
          </span>
        )}
      </div>
    </nav>
  )
}
