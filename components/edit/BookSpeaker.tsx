'use client'

import type { MouseEvent } from 'react'
import { openExport } from '@/lib/edit/exportStore'

/** Opens the Roll form preselected to speaking. Modified clicks fall through to the #sc-roll anchor. */
export function BookSpeaker() {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    openExport('speaking')
  }
  return (
    <a className="btn" href="#sc-roll" onClick={onClick} data-cursor="book">
      <i className="rec-dot" aria-hidden="true" />
      Book Dwayne to speak
    </a>
  )
}
