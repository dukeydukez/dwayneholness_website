import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Credits } from './Credits'

describe('Credits', () => {
  it('carries the verified rows', () => {
    const { container } = render(<Credits />)
    const t = (container.textContent ?? '').toLowerCase()
    for (const s of ['150+', '380+', 'Corex Creative', 'Stills photography', '@stan_bravo', 'GODfidence Conference 2026', 'fade out. © 2026 Dwayne Holness']) {
      expect(t).toContain(s.toLowerCase())
    }
    expect(t).not.toContain('calculated steps')
    expect(t).not.toContain('—')
    expect(t).not.toContain('award-winning')
  })
  it('booking link opens safely', () => {
    const { getByRole } = render(<Credits />)
    const a = getByRole('link', { name: 'Pick a time' })
    expect(a.getAttribute('rel')).toContain('noopener')
    expect(a).toHaveAttribute('target', '_blank')
  })
})
