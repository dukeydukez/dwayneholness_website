import type { ReactNode } from 'react'
import ReadingProgressBar from '@/components/ReadingProgressBar'
import ScrollToTop from '@/components/ScrollToTop'
import { RouteHud } from './RouteHud'
import { Credits } from './Credits'

/** Body subtree for every page: HUD, content, end credits. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <ReadingProgressBar />
      <RouteHud />
      <main>{children}</main>
      <Credits />
      <ScrollToTop />
    </>
  )
}
