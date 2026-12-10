import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent } from '@testing-library/react'

const lockScroll = vi.fn()
const scrollToY = vi.fn()
vi.mock('@/lib/edit/useScroll', () => ({
  lockScroll: (v: boolean) => lockScroll(v),
  scrollToY: (y: number, o?: { immediate?: boolean }) => scrollToY(y, o),
}))

import { Loader } from './Loader'


function setReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: reduce && q.includes('reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  window.history.replaceState({}, '', '/')
  document.documentElement.className = ''
  document.documentElement.classList.add('is-loading')
  scrollToY.mockClear()
  lockScroll.mockClear()
  setReducedMotion(false)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Loader', () => {
  it('counts 3-2-1 in the first second', () => {
    render(<Loader onDone={() => {}} />)
    const num = () => document.querySelector('.leader__num')?.textContent
    expect(num()).toBe('3')
    advance(400)
    expect(num()).toBe('2')
    advance(400)
    expect(num()).toBe('1')
  })

  it('shows dailies frames after 1 s with burn-in timecode', () => {
    render(<Loader onDone={() => {}} />)
    expect(document.documentElement).not.toHaveClass('is-dailies')
    advance(1100)
    expect(document.documentElement).toHaveClass('is-dailies')
    expect(screen.getByText(/dailies · December 7, 2025/)).toBeInTheDocument()
    expect(screen.getByTestId('burn-tc').textContent).toMatch(/^01:00:0[34]:\d\d$/)
    const img = document.querySelector('.dailies__img') as HTMLImageElement
    expect(img.getAttribute('src')).toMatch(/\/images\/edit\/flipbook\/\d\d\.jpg$/)
  })

  it('finishes by 2.4 s and sets session flag', () => {
    const onDone = vi.fn()
    render(<Loader onDone={onDone} />)
    advance(2400)
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(sessionStorage.getItem('dh-loader')).toBe('1')
    expect(document.documentElement).not.toHaveClass('is-loading')
    expect(document.querySelector('.loader')).toBeNull()
    expect(lockScroll).toHaveBeenNthCalledWith(1, true)
    expect(lockScroll).toHaveBeenLastCalledWith(false)
    expect(scrollToY).toHaveBeenCalledWith(0, { immediate: true })
  })

  it('skips on click, on any key, and on the Skip button', () => {
    const a = vi.fn()
    const first = render(<Loader onDone={a} />)
    advance(200)
    fireEvent.click(document.querySelector('.loader') as HTMLElement)
    expect(a).toHaveBeenCalledTimes(1)
    first.unmount()

    sessionStorage.clear()
    document.documentElement.classList.add('is-loading')
    const b = vi.fn()
    const second = render(<Loader onDone={b} />)
    advance(200)
    fireEvent.keyDown(window, { key: 'x' })
    expect(b).toHaveBeenCalledTimes(1)
    second.unmount()

    sessionStorage.clear()
    document.documentElement.classList.add('is-loading')
    const c = vi.fn()
    render(<Loader onDone={c} />)
    advance(200)
    expect(screen.getByRole('button', { name: /skip intro/i })).toHaveAttribute('data-cursor', 'skip')
    fireEvent.click(screen.getByRole('button', { name: /skip intro/i }))
    expect(c).toHaveBeenCalledTimes(1)
    advance(3000)
    expect(c).toHaveBeenCalledTimes(1)
  })

  it('shows last frame instantly under reduced motion', () => {
    setReducedMotion(true)
    const onDone = vi.fn()
    render(<Loader onDone={onDone} />)
    expect(document.documentElement).toHaveClass('is-dailies')
    const img = document.querySelector('.dailies__img') as HTMLImageElement
    expect(img.getAttribute('src')).toMatch(/20\.jpg$/)
    advance(1000)
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(sessionStorage.getItem('dh-loader')).toBe('1')
  })

  it('skips loader and keeps hash position on repeat visit', () => {
    sessionStorage.setItem('dh-loader', '1')
    window.history.replaceState({}, '', '/#sc-stage')
    document.documentElement.classList.remove('is-loading')
    render(<Loader onDone={() => {}} />)
    expect(document.querySelector('.loader')).toBeNull()
    advance(3000)
    expect(scrollToY).not.toHaveBeenCalled()
    expect(lockScroll).not.toHaveBeenCalled()
    expect(window.location.hash).toBe('#sc-stage')
  })

  it('does not scroll to top on finish when a hash is present', () => {
    window.history.replaceState({}, '', '/#sc-stage')
    const onDone = vi.fn()
    render(<Loader onDone={onDone} />)
    advance(2400)
    expect(onDone).toHaveBeenCalledTimes(1)
    expect(scrollToY).not.toHaveBeenCalled()
  })

  it('runs again on a repeat visit when ?loader=1 is present', () => {
    sessionStorage.setItem('dh-loader', '1')
    window.history.replaceState({}, '', '/?loader=1')
    render(<Loader onDone={() => {}} />)
    expect(document.querySelector('.loader')).not.toBeNull()
  })

  it('releases the scroll lock and listeners on unmount', () => {
    const { unmount } = render(<Loader onDone={() => {}} />)
    unmount()
    expect(lockScroll).toHaveBeenLastCalledWith(false)
  })

  it('ignores Tab and modifier chords but skips on Escape', () => {
    const onDone = vi.fn()
    render(<Loader onDone={onDone} />)
    advance(200)
    fireEvent.keyDown(window, { key: 'Tab' })
    fireEvent.keyDown(window, { key: 'Shift' })
    fireEvent.keyDown(window, { key: 'r', metaKey: true })
    fireEvent.keyDown(window, { key: 'l', ctrlKey: true })
    expect(onDone).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('dh-loader')).toBeNull()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('clears the head fail-safe timer when it mounts to run', () => {
    const spy = vi.spyOn(window, 'clearTimeout')
    window.__dhLoaderFailsafe = 4242
    render(<Loader onDone={() => {}} />)
    expect(spy).toHaveBeenCalledWith(4242)
  })

  it('does not treat ?loader=10 as a force', () => {
    sessionStorage.setItem('dh-loader', '1')
    window.history.replaceState({}, '', '/?loader=10')
    render(<Loader onDone={() => {}} />)
    expect(document.querySelector('.loader')).toBeNull()
  })
})
