'use client'

import { useRef } from 'react'
import { useMeasure, useScrollFrame } from '@/lib/edit/useScroll'
import { SELECTS } from '@/lib/edit/selects'
import './selects.css'

const SPROCKET_PITCH = 34
const END_PAD = 40

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n))
const pad2 = (n: number): string => String(n).padStart(2, '0')

/** Horizontal film strip driven by vertical scroll. Per frame: transform + one CSS var, no state. */
export function Selects() {
  const sectionRef = useRef<HTMLElement>(null)
  const filmRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLOListElement>(null)
  const geo = useRef({ top: 0, dist: 0 })

  useMeasure(() => {
    const section = sectionRef.current
    const track = trackRef.current
    if (!section || !track) return
    const vw = window.innerWidth
    const vh = window.innerHeight
    const dist = Math.max(0, track.scrollWidth - vw + END_PAD)
    section.style.height = `${dist + vh}px`
    geo.current = { top: section.offsetTop, dist }
  })

  useScrollFrame(({ y }) => {
    const track = trackRef.current
    const film = filmRef.current
    if (!track || !film) return
    const { top, dist } = geo.current
    const p = clamp((y - top) / Math.max(1, dist), 0, 1)
    const shift = p * dist
    track.style.transform = `translate3d(${-shift}px,0,0)`
    film.style.setProperty('--sprocket', `${-shift % SPROCKET_PITCH}px`)
  })

  return (
    <section ref={sectionRef} className="strip" id="sc-selects" data-clip="Selects">
      <div className="strip__sticky">
        <div className="strip__head">
          <span className="tc mono" data-tc-of="sc-selects">
            01:00:00:00
          </span>
          <h2 className="strip__title">
            Selects<span className="dim">, reel 02</span>
          </h2>
          <p className="strip__hint mono">keep scrolling to advance the reel</p>
        </div>
        <div ref={filmRef} className="strip__film">
          <ol ref={trackRef} className="strip__track" role="list">
            {SELECTS.map((s, i) => (
              <li className="frame" key={s.src}>
                <span className="frame__edge mono">
                  <span>dh 2027 ▸ {14 + i * 4}</span>
                  <span>{pad2(i + 1)}a</span>
                </span>
                <div className="frame__img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.src} alt={`${s.title}, ${s.note}`} width={s.w ?? 1600} height={s.h ?? 900} loading="lazy" decoding="async" />
                </div>
                <p className="frame__cap mono">
                  <b>{s.title}</b>
                  <span>{s.note}</span>
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
