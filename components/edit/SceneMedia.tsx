'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { useMeasure } from '@/lib/edit/useScroll'
import { SCRUB_FRAMES, scrubFrameSrc, scrubIndex, scrubTc, type Scene } from '@/lib/edit/scenes'
import './edit.css'

const matches = (q: string): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia(q).matches

/** Plate with grade wipe, burn-in slate and (fine pointers) hover-scrub. */
export function SceneMedia({ scene }: { scene: Scene }) {
  const anchor = useRef<HTMLAnchorElement>(null)
  const logImg = useRef<HTMLImageElement>(null)
  const recImg = useRef<HTMLImageElement>(null)
  const tcEl = useRef<HTMLSpanElement>(null)
  const barEl = useRef<HTMLSpanElement>(null)
  const hintEl = useRef<HTMLSpanElement>(null)

  useMeasure(() => {
    const a = anchor.current
    if (!a) return
    a.style.setProperty('--gw', `${a.offsetWidth}px`)
    const sw = a.closest('.scene')?.querySelector<HTMLElement>('.swap')
    sw?.style.setProperty('--sw', `${sw.offsetWidth}px`)
  })

  useEffect(() => {
    const a = anchor.current
    const log = logImg.current
    const rec = recImg.current
    const tcNode = tcEl.current
    const bar = barEl.current
    const scene$ = a?.closest('.scene') ?? null
    if (!a || !log || !rec || !tcNode || !bar || !scene$) return

    if (matches('(prefers-reduced-motion: reduce)')) {
      scene$.classList.add('is-graded')
      return
    }

    if (!matches('(pointer: fine)')) {
      if (hintEl.current) hintEl.current.textContent = 'log · scroll to grade'
      if (typeof IntersectionObserver === 'undefined') return
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => scene$.classList.toggle('is-graded', e.isIntersecting))
        },
        { rootMargin: '-35% 0px -35% 0px' },
      )
      io.observe(scene$)
      return () => io.disconnect()
    }

    const stillSrc = scene.still
    let frames: HTMLImageElement[] | null = null
    let last = -1

    const load = () => {
      if (frames) return
      frames = Array.from({ length: SCRUB_FRAMES }, (_, i) => {
        const im = new Image()
        im.src = scrubFrameSrc(scene.key, i)
        return im
      })
    }
    const onEnter = () => {
      load()
      a.classList.add('is-scrubbing')
    }
    const onMove = (e: PointerEvent) => {
      const r = a.getBoundingClientRect()
      const x = r.width > 0 ? Math.min(0.9999, Math.max(0, (e.clientX - r.left) / r.width)) : 0
      const i = scrubIndex(x)
      bar.style.setProperty('--sx', `${x * bar.offsetWidth}px`)
      tcNode.textContent = scrubTc(x, scene.durSec)
      const f = frames?.[i]
      if (f && i !== last && f.complete && f.naturalWidth !== 0) {
        // hard cut between frames, like a jog wheel
        rec.src = f.src
        log.src = f.src
        last = i
      }
    }
    const onLeave = () => {
      a.classList.remove('is-scrubbing')
      rec.src = stillSrc
      log.src = stillSrc
      last = -1
    }
    a.addEventListener('pointerenter', onEnter)
    a.addEventListener('pointermove', onMove)
    a.addEventListener('pointerleave', onLeave)
    return () => {
      a.removeEventListener('pointerenter', onEnter)
      a.removeEventListener('pointermove', onMove)
      a.removeEventListener('pointerleave', onLeave)
    }
  }, [scene])

  return (
    <Link
      ref={anchor}
      href={scene.href}
      className="scene__media grade"
      data-cursor="scrub"
      data-scrub={scene.key}
      data-dur={scene.durSec}
      aria-label={scene.label}
    >
      <span className="scrub" aria-hidden="true">
        <span ref={tcEl} className="scrub__tc mono">
          00:00:00:00
        </span>
        <span ref={barEl} className="scrub__bar">
          <i />
        </span>
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={logImg} className="grade__log" src={scene.still} alt={scene.alt} width={1600} height={900} loading="lazy" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={recImg} className="grade__rec" src={scene.still} alt="" aria-hidden="true" width={1600} height={900} loading="lazy" decoding="async" />
      <i className="grade__line" aria-hidden="true" />
      <span className="burn burn--tl mono">{scene.slate}</span>
      <span className="grade__hint mono">
        <span ref={hintEl} className="h-a">
          hover to scrub
        </span>
        <span className="h-b">graded · rec 709</span>
      </span>
    </Link>
  )
}
