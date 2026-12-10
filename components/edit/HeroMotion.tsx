'use client'

import { useRef } from 'react'
import { letterboxOpen } from '@/lib/edit/timecode'
import { useMeasure, useScrollFrame } from '@/lib/edit/useScroll'

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

const prefersReduced = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Els {
  section: HTMLElement
  barTop: HTMLElement
  barBot: HTMLElement
  pgm: HTMLElement
  name: HTMLElement
}

function find(): Els | null {
  const section = document.getElementById('sc-hero')
  if (!section) return null
  const q = (s: string) => section.querySelector<HTMLElement>(s)
  const barTop = q('.hero__bar-top')
  const barBot = q('.hero__bar-bot')
  const pgm = q('.hero__pgm')
  const name = q('.hero__name')
  return barTop && barBot && pgm && name ? { section, barTop, barBot, pgm, name } : null
}

/**
 * Drives the letterbox opening. Renders nothing; writes transforms straight to
 * the hero elements each frame (no React state). Under reduced motion the bars
 * stay closed at 2.39:1 and nothing moves.
 */
export function HeroMotion() {
  const els = useRef<Els | null>(null)
  const geo = useRef({ top: 0, len: 1 })

  useMeasure(() => {
    els.current = find()
    const e = els.current
    if (!e) return
    geo.current = {
      top: e.section.offsetTop,
      len: Math.max(1, e.section.offsetHeight - window.innerHeight),
    }
  })

  useScrollFrame(({ y }) => {
    const e = els.current
    if (!e || prefersReduced()) return
    const hp = clamp((y - geo.current.top) / geo.current.len, 0, 1)
    const open = letterboxOpen(hp)
    e.barTop.style.transform = `translate3d(0,${-open * 101}%,0)`
    e.barBot.style.transform = `translate3d(0,${open * 101}%,0)`
    e.pgm.style.transform = `scale(${1 + hp * 0.07}) translate3d(0,${hp * 2}vh,0)`
    e.name.style.transform = `translate3d(${-hp * 7}vw,0,0)`
  })

  return null
}
