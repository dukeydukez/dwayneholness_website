'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useScrollFrame } from '@/lib/edit/useScroll'
import './cursor.css'

export const CURSOR_LABELS: Readonly<Record<string, string>> = {
  scrub: 'scrub',
  play: 'play',
  view: 'view',
  cut: 'cut to',
  book: 'book',
  open: 'open ↗',
  grade: 'grade',
  skip: 'skip',
  top: 'top',
}

const FINE_QUERY = '(pointer: fine)'
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)'
const FOLLOW = 0.28
const OFFSCREEN = -100
const SETTLED_PX = 0.1

const matches = (q: string): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia(q).matches

function subscribeFine(cb: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const mql = window.matchMedia(FINE_QUERY)
  mql.addEventListener?.('change', cb)
  return () => mql.removeEventListener?.('change', cb)
}

/** Label for the nearest [data-cursor] ancestor of a hover target, or null. */
export function labelFor(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null
  const el = target.closest('[data-cursor]')
  if (!el) return null
  return CURSOR_LABELS[el.getAttribute('data-cursor') ?? ''] ?? 'view'
}

/** Crosshair + label chip for fine pointers. Transform written per frame via refs; no state. */
export function Cursor() {
  const fine = useSyncExternalStore(subscribeFine, () => matches(FINE_QUERY), () => false)
  if (!fine) return null
  return <CursorFine />
}

function CursorFine() {
  const rootRef = useRef<HTMLDivElement>(null)
  const chipRef = useRef<HTMLSpanElement>(null)
  const pos = useRef({ x: OFFSCREEN, y: OFFSCREEN, tx: OFFSCREEN, ty: OFFSCREEN, reduce: false })

  useEffect(() => {
    const root = document.documentElement
    root.classList.add('has-cursor')
    pos.current.reduce = matches(REDUCE_QUERY)
    const onMove = (e: MouseEvent): void => {
      pos.current.tx = e.clientX
      pos.current.ty = e.clientY
    }
    const onDown = (): void => rootRef.current?.classList.add('is-down')
    const onUp = (): void => rootRef.current?.classList.remove('is-down')
    const onOver = (e: MouseEvent): void => {
      const label = labelFor(e.target)
      if (label && chipRef.current) chipRef.current.textContent = label
      rootRef.current?.classList.toggle('is-on', label !== null)
    }
    const onLeave = (): void => {
      pos.current.tx = OFFSCREEN
      pos.current.ty = OFFSCREEN
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('mousedown', onDown)
    window.addEventListener('mouseup', onUp)
    document.addEventListener('mouseover', onOver)
    document.documentElement.addEventListener('mouseleave', onLeave)
    return () => {
      root.classList.remove('has-cursor')
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      document.removeEventListener('mouseover', onOver)
      document.documentElement.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  useScrollFrame(() => {
    const p = pos.current
    const dx = p.tx - p.x
    const dy = p.ty - p.y
    // Settled: skip the style write so an idle pointer costs nothing per frame.
    if (Math.abs(dx) < SETTLED_PX && Math.abs(dy) < SETTLED_PX) return
    const k = p.reduce ? 1 : FOLLOW
    p.x += dx * k
    p.y += dy * k
    if (rootRef.current) rootRef.current.style.transform = `translate3d(${p.x}px,${p.y}px,0)`
  })

  return (
    <div
      ref={rootRef}
      className="cursor"
      aria-hidden="true"
      style={{ transform: `translate3d(${OFFSCREEN}px,${OFFSCREEN}px,0)` }}
    >
      <span className="cursor__cross" />
      <span ref={chipRef} className="cursor__chip">view</span>
    </div>
  )
}
