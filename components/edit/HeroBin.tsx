'use client'

import Image from 'next/image'
import type { MouseEvent } from 'react'
import { openExport } from '@/lib/edit/exportStore'

interface Door {
  readonly name: string
  readonly meta: string
  readonly thumb: string
  readonly href: string
  readonly format?: 'speaking' | 'strategy'
}

const DOORS: readonly Door[] = [
  {
    name: 'Tell your story with Corex',
    meta: 'a001_founders.mov',
    thumb: '/images/edit/bin/hodans-story.jpg',
    href: 'https://corexcreative.com',
  },
  {
    name: 'Book Dwayne to speak',
    meta: 'a002_event_organizers.mov',
    thumb: '/images/edit/bin/godfidence-2026.jpg',
    href: '#sc-roll',
    format: 'speaking',
  },
  {
    name: 'Strategy & brand',
    meta: 'a003_entrepreneurs.mov',
    thumb: '/images/edit/bin/DH1.jpg',
    href: '#sc-roll',
    format: 'strategy',
  },
]

export function HeroBin() {
  const onDoor = (e: MouseEvent, format: Door['format']) => {
    if (!format) return
    const m = e as MouseEvent & { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }
    if (m.button !== 0 || m.metaKey || m.ctrlKey || m.shiftKey) return
    e.preventDefault()
    openExport(format)
  }
  return (
    <ul className="bin" role="list">
      {DOORS.map((d) => {
        const external = !d.format
        return (
          <li key={d.name}>
            <a
              className="clip"
              href={d.href}
              data-cursor={external ? 'open' : 'cut'}
              aria-label={d.name}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              onClick={(e) => onDoor(e, d.format)}
            >
              <span className="clip__thumb">
                <Image src={d.thumb} alt="" width={74} height={46} sizes="74px" quality={50} />
              </span>
              <span className="clip__meta mono" aria-hidden="true">{d.meta}</span>
              <span className="clip__name" aria-hidden="true">{d.name}</span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}
