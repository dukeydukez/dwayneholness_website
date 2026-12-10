import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

const frames: Array<() => void> = []
vi.mock('@/lib/edit/useScroll', () => ({
  useScrollFrame: (cb: () => void) => {
    frames.push(cb)
  },
}))

import { Cursor, labelFor, CURSOR_LABELS } from './Cursor'

function mockPointer(fine: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: fine && q.includes('pointer: fine'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  frames.length = 0
  document.documentElement.classList.remove('has-cursor')
})

describe('Cursor', () => {
  it('cursor not rendered on coarse pointers', () => {
    mockPointer(false)
    const { container } = render(<Cursor />)
    expect(container.querySelector('.cursor')).toBeNull()
    expect(document.documentElement).not.toHaveClass('has-cursor')
  })

  it('renders aria-hidden on fine pointers and flags the root', () => {
    mockPointer(true)
    const { container, unmount } = render(<Cursor />)
    const c = container.querySelector('.cursor')
    expect(c).toHaveAttribute('aria-hidden', 'true')
    expect(document.documentElement).toHaveClass('has-cursor')
    unmount()
    expect(document.documentElement).not.toHaveClass('has-cursor')
  })

  it('shows label from nearest [data-cursor]', () => {
    mockPointer(true)
    const { container, getByText } = render(
      <>
        <a href="#x" data-cursor="open">
          <span>inner</span>
        </a>
        <p>plain</p>
        <Cursor />
      </>,
    )
    const cursor = container.querySelector('.cursor') as HTMLElement
    fireEvent.mouseOver(getByText('inner'))
    expect(cursor.querySelector('.cursor__chip')).toHaveTextContent('open ↗')
    expect(cursor).toHaveClass('is-on')
    fireEvent.mouseOver(getByText('plain'))
    expect(cursor).not.toHaveClass('is-on')
  })

  it('follows the pointer by writing a transform each frame', () => {
    mockPointer(true)
    const { container } = render(<Cursor />)
    const cursor = container.querySelector('.cursor') as HTMLElement
    fireEvent.mouseMove(window, { clientX: 200, clientY: 100 })
    for (let i = 0; i < 60; i++) frames.forEach((f) => f())
    const m = /translate3d\(([-\d.]+)px,([-\d.]+)px,0\)/.exec(cursor.style.transform)
    expect(m).not.toBeNull()
    expect(Number(m?.[1])).toBeCloseTo(200, 0)
    expect(Number(m?.[2])).toBeCloseTo(100, 0)
  })

  it('skips the transform write once settled', () => {
    mockPointer(true)
    const { container } = render(<Cursor />)
    const cursor = container.querySelector('.cursor') as HTMLElement
    fireEvent.mouseMove(window, { clientX: 50, clientY: 50 })
    for (let i = 0; i < 80; i++) frames.forEach((f) => f())
    const settled = cursor.style.transform
    cursor.style.transform = 'none'
    frames.forEach((f) => f())
    expect(cursor.style.transform).toBe('none')
    expect(settled).not.toBe('')
  })

  it('maps keys to labels and falls back to view', () => {
    const el = document.createElement('div')
    el.setAttribute('data-cursor', 'cut')
    expect(labelFor(el)).toBe(CURSOR_LABELS.cut)
    el.setAttribute('data-cursor', 'mystery')
    expect(labelFor(el)).toBe('view')
    expect(labelFor(null)).toBeNull()
  })
})
