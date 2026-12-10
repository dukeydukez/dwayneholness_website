'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import Lenis from 'lenis'
import { easeInOut } from './timecode'

export interface ScrollState {
  y: number
  vh: number
  vw: number
  max: number
}

type FrameCb = (s: ScrollState) => void
type MeasureCb = () => void

const SCROLL_TO_EL_SECONDS = 1.6

interface Engine {
  lenis: Lenis | null
  rafId: number | null
  dirty: boolean
  locked: boolean
  prevOverflow: string
  teardown: () => void
}

let engine: Engine | null = null
const frameSubs = new Set<{ current: FrameCb }>()
const measureSubs = new Set<{ current: MeasureCb }>()
let lockedWanted = false

const prefersReduced = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

function readState(e: Engine): ScrollState {
  const vh = window.innerHeight
  const vw = window.innerWidth
  const max = Math.max(1, document.documentElement.scrollHeight - vh)
  const y = e.lenis ? e.lenis.scroll : window.scrollY
  return { y, vh, vw, max }
}

function reportSubscriberError(err: unknown): void {
  if (typeof globalThis.reportError === 'function') globalThis.reportError(err)
  else console.error(err)
}

function runMeasures(): void {
  measureSubs.forEach((r) => {
    try {
      r.current()
    } catch (err) {
      reportSubscriberError(err)
    }
  })
  // Measures can resize sections (Selects sets its height) and Lenis clamps scrollTo to its cached
  // limit. Refresh dimensions only: lenis.resize() would also reset target scroll and kill a glide.
  engine?.lenis?.dimensions?.resize()
}

function applyLock(e: Engine, locked: boolean): void {
  if (locked === e.locked) return
  e.locked = locked
  const root = document.documentElement
  if (locked) {
    e.prevOverflow = root.style.overflow
    root.style.overflow = 'hidden'
    e.lenis?.stop()
  } else {
    root.style.overflow = e.prevOverflow
    e.lenis?.start()
  }
}

/** Start the single rAF loop. Called by <ScrollEngine> on mount. */
export function startEngine(): void {
  if (engine) return
  const lenis = prefersReduced()
    ? null
    : new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.95, autoRaf: false })
  const e: Engine = { lenis, rafId: null, dirty: false, locked: false, prevOverflow: '', teardown: () => {} }
  engine = e

  const markDirty = () => {
    e.dirty = true
  }
  window.addEventListener('resize', markDirty)
  window.addEventListener('load', markDirty)
  let fontsCancelled = false
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      if (!fontsCancelled) markDirty()
    })
  }

  const loop = (now: number) => {
    if (e.lenis) e.lenis.raf(now)
    try {
      if (e.dirty) {
        e.dirty = false
        runMeasures()
      }
      const s = readState(e)
      frameSubs.forEach((r) => {
        try {
          r.current(s)
        } catch (err) {
          reportSubscriberError(err)
        }
      })
    } finally {
      e.rafId = requestAnimationFrame(loop)
    }
  }

  e.teardown = () => {
    fontsCancelled = true
    window.removeEventListener('resize', markDirty)
    window.removeEventListener('load', markDirty)
    if (e.rafId !== null) cancelAnimationFrame(e.rafId)
    if (e.locked) {
      document.documentElement.style.overflow = e.prevOverflow
      e.locked = false
    }
    e.lenis?.destroy()
  }

  runMeasures()
  if (lockedWanted) applyLock(e, true)
  e.rafId = requestAnimationFrame(loop)
}

/** Stop the loop and release Lenis. Called by <ScrollEngine> on unmount. */
export function stopEngine(): void {
  if (!engine) return
  engine.teardown()
  engine = null
  lockedWanted = false
}

/** Per-frame callback with { y, vh, vw, max }. Latest callback is used without re-subscribing. */
export function useScrollFrame(cb: FrameCb): void {
  const ref = useRef(cb)
  useLayoutEffect(() => {
    ref.current = cb
  })
  useEffect(() => {
    frameSubs.add(ref)
    return () => {
      frameSubs.delete(ref)
    }
  }, [])
}

/** Layout read: runs on mount, resize, load and document.fonts.ready. */
export function useMeasure(cb: MeasureCb): void {
  const ref = useRef(cb)
  useLayoutEffect(() => {
    ref.current = cb
  })
  useEffect(() => {
    measureSubs.add(ref)
    if (engine) ref.current()
    return () => {
      measureSubs.delete(ref)
    }
  }, [])
}

export function scrollToY(y: number, opts?: { immediate?: boolean }): void {
  if (engine?.lenis) {
    if (opts?.immediate) engine.lenis.scrollTo(y, { immediate: true, force: true })
    else engine.lenis.scrollTo(y)
    return
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      // 'instant' overrides html { scroll-behavior: smooth } so native jumps never animate.
      window.scrollTo({ top: y, behavior: 'instant' })
    } catch {
      /* environments without scroll support */
    }
  }
}

export function scrollToEl(el: Element): void {
  if (engine?.lenis) {
    engine.lenis.scrollTo(el as HTMLElement, {
      duration: SCROLL_TO_EL_SECONDS,
      easing: easeInOut,
    })
    return
  }
  if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'instant' })
}

export function lockScroll(locked: boolean): void {
  lockedWanted = locked
  if (engine) applyLock(engine, locked)
}
