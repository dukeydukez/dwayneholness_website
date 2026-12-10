'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { BOOK_CALL_URL, STUDIO_URL } from '@/lib/edit/nav'
import { IndexMenu } from './IndexMenu'
import { RecClock } from './RecClock'
import './shell.css'

type Props = { variant: 'home' | 'page'; onLight?: boolean }

export function Hud({ variant, onLight = false }: Props) {
  const [atTop, setAtTop] = useState(variant === 'home')

  useEffect(() => {
    if (variant !== 'home') {
      setAtTop(false)
      return
    }
    const onScroll = () => setAtTop(window.scrollY < 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [variant])

  const cls = ['hud', onLight ? 'on-light' : '', variant === 'home' && atTop ? 'at-top' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <header className={cls}>
      <Link className="hud__mark" href="/">Dwayne Holness</Link>
      <RecClock />
      <nav className="hud__nav" aria-label="Quick links">
        <a href={STUDIO_URL} target="_blank" rel="noopener noreferrer">Corex Creative</a>
        <IndexMenu />
        <a className="hud__cta" href={BOOK_CALL_URL} target="_blank" rel="noopener noreferrer">Book a call</a>
      </nav>
    </header>
  )
}
