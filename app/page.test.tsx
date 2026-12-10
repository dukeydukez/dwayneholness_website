import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'

vi.mock('@/lib/edit/useScroll', () => ({
  useScrollFrame: () => {},
  useMeasure: () => {},
  scrollToY: () => {},
  scrollToEl: () => {},
  lockScroll: () => {},
  startEngine: () => {},
  stopEngine: () => {},
}))

import Home from './page'

describe('Home page', () => {
  it('page.tsx renders sections in order Title, V.O., Scenes, Selects, Stage, The Edit, Roll', () => {
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({
      matches: false,
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia
    const { container } = render(
      <main>
        <Home />
      </main>,
    )
    const clips = Array.from(container.querySelectorAll('main > section[data-clip]')).map((s) =>
      s.getAttribute('data-clip'),
    )
    expect(clips).toEqual(['Title', 'V.O.', 'Scenes', 'Selects', 'Stage', 'The Edit', 'Roll'])
    expect(container.querySelector('nav.timeline')).not.toBeNull()
    expect(container.querySelector('.grain')).toHaveAttribute('aria-hidden', 'true')
  })
})
