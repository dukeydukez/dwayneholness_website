import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { RecClock } from './RecClock'

afterEach(() => vi.useRealTimers())

describe('RecClock', () => {
  it('starts at 01:00:00:00 and ticks from mount', () => {
    vi.useFakeTimers()
    render(<RecClock />)
    expect(screen.getByText('01:00:00:00')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(2000) })
    expect(screen.getByText(/^01:00:0[12]:\d\d$/)).toBeInTheDocument()
  })

  it('ticks without re-rendering React and stops on unmount', () => {
    vi.useFakeTimers()
    const clear = vi.spyOn(window, 'clearInterval')
    const { container, unmount } = render(<RecClock />)
    const code = container.querySelector('.hud__rec > span')!
    act(() => { vi.advanceTimersByTime(1000) })
    expect(code.textContent).toMatch(/^01:00:0[01]:\d\d$/)
    expect(code.textContent).not.toBe('01:00:00:00')
    unmount()
    expect(clear).toHaveBeenCalled()
  })
})
