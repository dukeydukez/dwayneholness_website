import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('./fonts', () => ({
  display: { variable: 'd' }, text: { variable: 't' }, mono: { variable: 'm' },
}))
vi.mock('./providers', () => ({ PostHogProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock('next/script', () => ({ default: () => null }))
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: () => {} }) }))

import RootLayout from './layout'

describe('RootLayout', () => {
  const html = renderToStaticMarkup(<RootLayout><p>page body</p></RootLayout>)
  it('renders the new shell around children', () => {
    expect(html).toContain('page body')
    expect(html).toContain('Book a call')
    expect(html).toContain('fade out.')
  })
  it('does not render the newsletter popup or discovery chat', () => {
    expect(html).not.toContain('data-testid="newsletter-popup"')
    expect(html).not.toContain('data-testid="discovery-chat"')
    expect(html).not.toContain('Start free brand discovery session')
  })
  it('drops the theme script', () => {
    expect(html).not.toContain('data-theme')
  })
})
