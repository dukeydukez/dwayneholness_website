import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'

vi.mock('@/lib/edit/exportStore', () => ({ openExport: vi.fn() }))

import { openExport } from '@/lib/edit/exportStore'
import { Stage } from './Stage'

const disconnectSpy = vi.fn()
let ioCb: ((e: { isIntersecting: boolean }[]) => void) | null = null
class FakeIO {
  constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
    ioCb = cb
  }
  observe() {}
  disconnect() {
    disconnectSpy()
  }
  unobserve() {}
}

const mm = (reduced: boolean) => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce') ? reduced : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}
const inView = (v: boolean) => act(() => ioCb?.([{ isIntersecting: v }]))
const adv = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
const pgm = (c: HTMLElement) => c.querySelector('.pgm__img') as HTMLImageElement
const cam = (c: HTMLElement) => c.querySelector('.pgm__cap span')?.textContent

beforeEach(() => {
  vi.useFakeTimers()
  ioCb = null
  disconnectSpy.mockClear()
  vi.stubGlobal('IntersectionObserver', FakeIO)
  mm(false)
  vi.mocked(openExport).mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Stage', () => {
  it('renders section id, clip, six angles with labels', () => {
    const { container } = render(<Stage />)
    const s = container.querySelector('#sc-stage')
    expect(s?.getAttribute('data-clip')).toBe('Stage')
    expect(container.querySelectorAll('.angle')).toHaveLength(6)
    expect(screen.getByRole('button', { name: 'Cut to camera a, CIBC Entrepreneurship Award, BlackNorth Gala 2026' })).toBeTruthy()
    expect(pgm(container).getAttribute('src')).toContain('blacknorth-award-BNG2026-464.jpg')
  })

  it('cuts to next angle every 2600 ms while in view', () => {
    const { container } = render(<Stage />)
    inView(true)
    adv(2600)
    expect(cam(container)).toBe('cam b')
    expect(pgm(container).getAttribute('src')).toContain('BHMCorexCT-4621.jpg')
    adv(2600)
    expect(cam(container)).toBe('cam c')
  })

  it('does not cut when out of view', () => {
    const { container } = render(<Stage />)
    inView(false)
    adv(10000)
    expect(cam(container)).toBe('cam a')
  })

  it('stops cutting after leaving view', () => {
    const { container } = render(<Stage />)
    inView(true)
    adv(2600)
    expect(cam(container)).toBe('cam b')
    inView(false)
    adv(10000)
    expect(cam(container)).toBe('cam b')
  })

  it('clears interval and disconnects observer on unmount', () => {
    const clearSpy = vi.spyOn(globalThis, 'clearInterval')
    const { unmount } = render(<Stage />)
    unmount()
    expect(clearSpy).toHaveBeenCalled()
    expect(disconnectSpy).toHaveBeenCalled()
  })

  it('hover holds for 6 s', () => {
    const { container } = render(<Stage />)
    inView(true)
    fireEvent.mouseEnter(screen.getAllByRole('button', { name: /^Cut to camera/ })[3])
    expect(cam(container)).toBe('cam d')
    adv(5000)
    expect(cam(container)).toBe('cam d')
    adv(2800)
    expect(cam(container)).toBe('cam e')
  })

  it('click sets aria-pressed and holds 9 s', () => {
    const { container } = render(<Stage />)
    inView(true)
    const btns = screen.getAllByRole('button', { name: /^Cut to camera/ })
    fireEvent.click(btns[2])
    expect(btns[2].getAttribute('aria-pressed')).toBe('true')
    expect(btns[0].getAttribute('aria-pressed')).toBe('false')
    adv(8000)
    expect(cam(container)).toBe('cam c')
    adv(2600)
    expect(cam(container)).toBe('cam d')
  })

  it('no auto cuts under reduced motion, manual still works', () => {
    mm(true)
    const { container } = render(<Stage />)
    inView(true)
    adv(20000)
    expect(cam(container)).toBe('cam a')
    fireEvent.click(screen.getAllByRole('button', { name: /^Cut to camera/ })[4])
    expect(cam(container)).toBe('cam e')
  })

  it('talk list, keynote line with label, booking opens speaking export', () => {
    const { container } = render(<Stage />)
    expect(container.querySelectorAll('.talks li')).toHaveLength(4)
    expect(screen.getByText('Brand Architecture for Founders')).toBeTruthy()
    const q = container.querySelector('.stage__quote') as HTMLElement
    expect(q.textContent).toContain('keynote line')
    expect(q.textContent).toContain('“Be the architect, not the operator.”')
    fireEvent.click(screen.getByRole('link', { name: 'Book Dwayne to speak' }))
    expect(openExport).toHaveBeenCalledWith('speaking')
  })
  it('pause control stops the auto-cut until the user resumes', () => {
    const { container } = render(<Stage />)
    inView(true)
    const pause = screen.getByRole('button', { name: 'Pause auto-cut' })
    expect(pause.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(pause)
    expect(pause.getAttribute('aria-pressed')).toBe('true')
    adv(20000)
    expect(cam(container)).toBe('cam a')
    // leaving and re-entering view keeps it paused
    inView(false)
    inView(true)
    adv(20000)
    expect(cam(container)).toBe('cam a')
    fireEvent.click(pause)
    expect(pause.getAttribute('aria-pressed')).toBe('false')
    adv(2600)
    expect(cam(container)).toBe('cam b')
  })

  it('manual cuts still work while paused and do not resume the auto-cut', () => {
    const { container } = render(<Stage />)
    inView(true)
    fireEvent.click(screen.getByRole('button', { name: 'Pause auto-cut' }))
    fireEvent.click(screen.getAllByRole('button', { name: /^Cut to camera/ })[3])
    expect(cam(container)).toBe('cam d')
    adv(30000)
    expect(cam(container)).toBe('cam d')
  })

  it('pause control shows its state as visible text', () => {
    render(<Stage />)
    const pause = screen.getByRole('button', { name: 'Pause auto-cut' })
    expect(pause.textContent).toContain('pause')
    fireEvent.click(pause)
    expect(pause.textContent).toContain('play')
  })
})
