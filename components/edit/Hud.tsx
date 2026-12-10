'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { BOOK_CALL_URL, STUDIO_URL } from '@/lib/edit/nav'
import { useMeasure, useScrollFrame } from '@/lib/edit/useScroll'
import { IndexMenu } from './IndexMenu'
import { RecClock } from './RecClock'
import './shell.css'

type Props = { variant: 'home' | 'page'; onLight?: boolean }

/** The HUD sits clear of the hero until 20% of the letterbox scroll is spent. */
const AT_TOP_SHARE = 0.2
/** px line under the HUD that decides when it sits over the light Roll band. */
const LIGHT_PROBE_PX = 50

/**
 * Fixed top bar. On the home variant the scroll engine drives `at-top` and
 * `on-light` as class toggles on the header (no React state per frame).
 */
export function Hud({ variant, onLight = false }: Props) {
  const headerRef = useRef<HTMLElement>(null)
  const geo = useRef<{ atTopUntil: number; roll: HTMLElement | null }>({ atTopUntil: 0, roll: null })

  useMeasure(() => {
    if (variant !== 'home') return
    const hero = document.getElementById('sc-hero')
    const heroLen = hero ? Math.max(0, hero.offsetHeight - window.innerHeight) : 0
    geo.current = {
      atTopUntil: hero ? hero.offsetTop + heroLen * AT_TOP_SHARE : 0,
      roll: document.getElementById('sc-roll'),
    }
  })

  useScrollFrame(({ y }) => {
    const el = headerRef.current
    if (!el || variant !== 'home') return
    el.classList.toggle('at-top', y < geo.current.atTopUntil)
    const r = geo.current.roll?.getBoundingClientRect()
    const overLight = r ? r.top < LIGHT_PROBE_PX && r.bottom > LIGHT_PROBE_PX : false
    el.classList.toggle('on-light', onLight || overLight)
  })

  const cls = ['hud', onLight ? 'on-light' : '', variant === 'home' ? 'at-top' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <header ref={headerRef} className={cls}>
      <Link className="hud__mark" href="/" data-cursor="top">Dwayne Holness</Link>
      <RecClock />
      <nav className="hud__nav" aria-label="Quick links">
        <a href={STUDIO_URL} target="_blank" rel="noopener noreferrer" data-cursor="open">Corex Creative</a>
        <IndexMenu />
        <a className="hud__cta" href={BOOK_CALL_URL} target="_blank" rel="noopener noreferrer" data-cursor="book">Book a call</a>
      </nav>
    </header>
  )
}
