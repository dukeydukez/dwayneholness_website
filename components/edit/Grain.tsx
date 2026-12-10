'use client'

import { useEffect, useRef } from 'react'
import './cursor.css'

const TILE = 180
const MAX_ALPHA = 120

/** Draws a 180×180 noise tile once and returns it as a data URL (null without canvas). */
export function makeGrainTile(rand: () => number = Math.random): string | null {
  const c = document.createElement('canvas')
  c.width = TILE
  c.height = TILE
  const ctx = c.getContext?.('2d')
  if (!ctx) return null
  const img = ctx.createImageData(TILE, TILE)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rand() * 255
    img.data[i] = v
    img.data[i + 1] = v
    img.data[i + 2] = v
    img.data[i + 3] = rand() * MAX_ALPHA
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL()
}

/** Fixed film-grain + vignette overlays. The grain tile steps via CSS; reduced motion holds it still. */
export function Grain() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let url: string | null = null
    try {
      url = makeGrainTile()
    } catch {
      url = null // canvas unavailable: the page simply renders without grain
    }
    if (url && ref.current) ref.current.style.backgroundImage = `url(${url})`
  }, [])
  return (
    <>
      <div ref={ref} className="grain" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
    </>
  )
}
