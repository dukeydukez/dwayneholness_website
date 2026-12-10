import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Hud } from './Hud'
import { INDEX_LINKS, BOOK_CALL_URL } from '@/lib/edit/nav'

describe('Hud', () => {
  it('renders the mark, studio link and booking CTA', () => {
    render(<Hud variant="page" />)
    expect(screen.getByRole('link', { name: 'Dwayne Holness' })).toHaveAttribute('href', '/')
    const studio = screen.getByRole('link', { name: 'Corex Creative' })
    expect(studio).toHaveAttribute('href', 'https://corexcreative.com')
    expect(studio.getAttribute('rel')).toContain('noopener')
    const book = screen.getByRole('link', { name: 'Book a call' })
    expect(book).toHaveAttribute('href', BOOK_CALL_URL)
    expect(book).toHaveAttribute('target', '_blank')
  })

  it('opens and closes the Index disclosure', () => {
    render(<Hud variant="page" />)
    const btn = screen.getByRole('button', { name: 'Index' })
    expect(btn).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(btn)
    expect(btn).toHaveAttribute('aria-expanded', 'true')
    for (const l of INDEX_LINKS) {
      expect(screen.getByRole('link', { name: l.label })).toHaveAttribute('href', l.href)
    }
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(btn).toHaveAttribute('aria-expanded', 'false')
    expect(btn).toHaveFocus()
  })

  it('applies at-top only on the home variant', () => {
    const { container, rerender } = render(<Hud variant="home" />)
    expect(container.querySelector('header')).toHaveClass('at-top')
    rerender(<Hud variant="page" />)
    expect(container.querySelector('header')).not.toHaveClass('at-top')
  })

  it('applies on-light when asked', () => {
    const { container } = render(<Hud variant="page" onLight />)
    expect(container.querySelector('header')).toHaveClass('on-light')
  })
})

describe('Hud scroll states (home)', () => {
  it('drops at-top past the hero threshold and goes on-light over the Roll band', async () => {
    const { vi } = await import('vitest')
    const { act } = await import('@testing-library/react')
    const { ScrollEngine } = await import('./ScrollEngine')
    const queue: Array<(t: number) => void> = []
    vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => {
      queue.push(cb)
      return queue.length
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({
      matches: q.includes('reduce'),
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia
    const flush = () =>
      act(() => {
        queue.splice(0).forEach((cb) => cb(16))
      })

    const hero = document.createElement('section')
    hero.id = 'sc-hero'
    Object.defineProperty(hero, 'offsetHeight', { value: window.innerHeight + 1000 })
    const roll = document.createElement('section')
    roll.id = 'sc-roll'
    let rollTop = 2000
    roll.getBoundingClientRect = () => ({ top: rollTop, bottom: rollTop + 800 }) as DOMRect
    document.body.append(hero, roll)

    const { container, unmount } = render(
      <>
        <Hud variant="home" />
        <ScrollEngine />
      </>,
    )
    const header = container.querySelector('header')!
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    flush()
    expect(header).toHaveClass('at-top')
    expect(header).not.toHaveClass('on-light')

    Object.defineProperty(window, 'scrollY', { value: 600, configurable: true })
    rollTop = 0
    flush()
    expect(header).not.toHaveClass('at-top')
    expect(header).toHaveClass('on-light')

    unmount()
    hero.remove()
    roll.remove()
    vi.unstubAllGlobals()
  })
})
