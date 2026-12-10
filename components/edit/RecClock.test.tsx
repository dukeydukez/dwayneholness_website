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
})
