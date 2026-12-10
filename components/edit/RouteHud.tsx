'use client'

import { usePathname } from 'next/navigation'
import { Hud } from './Hud'

/** Picks the HUD variant from the route so Shell can stay a server component. */
export function RouteHud() {
  const pathname = usePathname()
  return <Hud variant={pathname === '/' ? 'home' : 'page'} />
}
