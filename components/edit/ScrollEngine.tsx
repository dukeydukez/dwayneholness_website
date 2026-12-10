'use client'

import { useEffect, type ReactNode } from 'react'
import { startEngine, stopEngine } from '@/lib/edit/useScroll'

/** Owns the Lenis instance and the single rAF loop for the homepage. */
export function ScrollEngine({ children }: { children?: ReactNode }) {
  useEffect(() => {
    startEngine()
    return stopEngine
  }, [])
  return <>{children}</>
}
