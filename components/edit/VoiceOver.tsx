'use client'

import { useRef } from 'react'
import { useMeasure, useScrollFrame } from '@/lib/edit/useScroll'
import './vo.css'

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))

const prefersReduced = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface Cue {
  n: number
  time: string
  text: string
}

const CUES: readonly Cue[] = [
  {
    n: 1,
    time: '01:00:31:04 → 01:00:35:18',
    text: "I'm a filmmaker first. Strategist and speaker second, because the edit taught me both.",
  },
  {
    n: 2,
    time: '01:00:36:02 → 01:00:44:11',
    text: 'Since 2012, Corex Creative has told stories for more than 150 clients. Founders, families and institutions building something meant to outlast them.',
  },
  {
    n: 3,
    time: '01:00:45:00 → 01:00:51:07',
    text: "The edit is where a story finds out what it's really about. That's where I live.",
  },
]

const META: readonly (readonly [string, string])[] = [
  ['clients since 2012', '150+'],
  ['creatives paid or employed since 2013', '380+'],
  ['repeat clients', '27'],
]

/** Word-by-word subtitle fill, scroll-driven. DOM writes only (class toggles). */
export function VoiceOver() {
  const sectionRef = useRef<HTMLElement>(null)
  const words = useRef<HTMLElement[]>([])
  const geo = useRef({ top: 0, height: 1 })
  const lastLit = useRef(-1)
  const reduced = useRef(false)

  const apply = (lit: number): void => {
    if (lit === lastLit.current) return
    words.current.forEach((w, i) => w.classList.toggle('on', i < lit))
    lastLit.current = lit
  }

  useMeasure(() => {
    const s = sectionRef.current
    if (!s) return
    words.current = Array.from(s.querySelectorAll<HTMLElement>('.cue__text .w'))
    geo.current = { top: s.offsetTop, height: Math.max(1, s.offsetHeight) }
    reduced.current = prefersReduced()
    if (reduced.current) apply(words.current.length)
  })

  useScrollFrame(({ y, vh }) => {
    if (reduced.current || words.current.length === 0) return
    const p = clamp((y + vh * 0.7 - geo.current.top) / (geo.current.height * 0.62), 0, 1)
    apply(Math.round(p * words.current.length))
  })

  return (
    <section ref={sectionRef} className="vo" id="sc-vo" data-clip="V.O.">
      <div className="sec-head">
        <span className="tc mono" data-tc-of="sc-vo">
          01:00:00:00
        </span>
        <span className="sec-head__name mono">dwayne (v.o.)</span>
      </div>
      <div className="vo__cues js-vo">
        {CUES.map((c) => (
          <div className="cue" key={c.n}>
            <span className="cue__time mono">
              <b>{c.n}</b> {c.time}
            </span>
            <p className="cue__text">
              {c.text.split(/\s+/).map((w, i, a) => (
                <span key={i}>
                  <span className="w">{w}</span>
                  {i < a.length - 1 ? ' ' : null}
                </span>
              ))}
            </p>
          </div>
        ))}
      </div>
      <dl className="vo__meta mono">
        {META.map(([dt, dd]) => (
          <div key={dt}>
            <dt>{dt}</dt>
            <dd>{dd}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
