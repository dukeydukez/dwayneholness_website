import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

vi.mock('@/lib/edit/useScroll', () => ({ useMeasure: () => {}, useScrollFrame: () => {} }))
vi.mock('@/lib/edit/exportStore', () => ({ openExport: vi.fn() }))

import { openExport } from '@/lib/edit/exportStore'
import { TheEdit } from './TheEdit'

beforeEach(() => vi.mocked(openExport).mockClear())

describe('TheEdit', () => {
  it('renders three rows as buttons (not mailto links)', () => {
    const { container } = render(<TheEdit />)
    const rows = container.querySelectorAll('.edl__row')
    expect(rows).toHaveLength(3)
    rows.forEach((r) => {
      expect(r.tagName).toBe('BUTTON')
      expect(r.getAttribute('type')).toBe('button')
    })
    expect(container.querySelector('a[href^="mailto:"]')).toBeNull()
    expect(container.querySelector('section')?.getAttribute('id')).toBe('sc-edit')
    expect(container.querySelector('section')?.getAttribute('data-clip')).toBe('The Edit')
  })

  it("clicking row 002 calls openExport('strategy','brand-growth-session')", async () => {
    render(<TheEdit />)
    await userEvent.click(screen.getByText('Strategic Brand & Growth Session'))
    expect(openExport).toHaveBeenCalledWith('strategy', 'brand-growth-session')
  })

  it('rows 001 and 003 pass their formats and offers', async () => {
    render(<TheEdit />)
    await userEvent.click(screen.getByText('Creative Strategy Session'))
    await userEvent.click(screen.getByText('Production & Strategy'))
    expect(openExport).toHaveBeenNthCalledWith(1, 'strategy', 'creative-strategy-session')
    expect(openExport).toHaveBeenNthCalledWith(2, 'corex', 'production-strategy')
  })

  it('row hover underline is a bottom line, no left border', () => {
    const css = readFileSync(join(__dirname, 'theedit.css'), 'utf8')
    const before = css.match(/\.edl__row::before\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(before).toMatch(/bottom:\s*-1px/)
    expect(before).toMatch(/height:\s*1px/)
    expect(css).not.toMatch(/\.edl__row[^{]*\{[^}]*border-left/)
    expect(css).not.toMatch(/transition:\s*all|transition-all/)
  })
  it('exposes the three rows as named buttons in a group, no table roles', () => {
    const { container } = render(<TheEdit />)
    const group = screen.getByRole('group', { name: /edit decision list/i })
    const btns = within(group).getAllByRole('button')
    expect(btns).toHaveLength(3)
    expect(btns[0]).toHaveAccessibleName(/Creative Strategy Session/)
    expect(btns[1]).toHaveAccessibleName(/Strategic Brand & Growth Session/)
    expect(btns[2]).toHaveAccessibleName(/Production & Strategy/)
    expect(container.querySelector('[role="row"], [role="cell"], [role="table"]')).toBeNull()
  })

  it('portrait renders the grade structure', () => {
    const { container } = render(<TheEdit />)
    const fig = container.querySelector('figure.edit__portrait')!
    expect(fig.classList.contains('grade')).toBe(true)
    expect(fig.getAttribute('data-cursor')).toBe('grade')
    expect(fig.querySelector('img.grade__log')).not.toBeNull()
    expect(fig.querySelector('img.grade__rec')?.getAttribute('aria-hidden')).toBe('true')
    expect(fig.querySelector('i.grade__line')).not.toBeNull()
  })

  it('portrait is decorative: not in the tab order, no focus-within reveal', () => {
    const { container } = render(<TheEdit />)
    expect(container.querySelector('figure.edit__portrait')!.hasAttribute('tabindex')).toBe(false)
    const css = readFileSync(join(__dirname, 'theedit.css'), 'utf8')
    expect(css).not.toMatch(/grade--still:focus-within/)
  })
})
