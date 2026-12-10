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
