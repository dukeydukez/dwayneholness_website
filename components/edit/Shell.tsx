import type { ReactNode } from 'react'
import { RouteHud } from './RouteHud'
import { Credits } from './Credits'

/** Body subtree for every page: HUD, content, end credits. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <RouteHud />
      <main>{children}</main>
      <Credits />
    </>
  )
}
