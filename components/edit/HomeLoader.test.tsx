import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render } from '@testing-library/react'

const scrollToY = vi.fn()
vi.mock('@/lib/edit/useScroll', () => ({ scrollToY: (...a: unknown[]) => scrollToY(...a) }))
let captured: (() => void) | null = null
vi.mock('./Loader', () => ({
  Loader: ({ onDone }: { onDone: () => void }) => {
    captured = onDone
    return null
  },
}))

import { HomeLoader, hashTarget } from './HomeLoader'

let queue: Array<FrameRequestCallback> = []
beforeEach(() => {
  queue = []
  scrollToY.mockClear()
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => queue.push(cb))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    if (id > 0) queue[id - 1] = () => {}
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('HomeLoader', () => {
  it('does nothing without a hash (never jumps to top)', () => {
    render(<HomeLoader />)
    captured?.()
    queue.forEach((cb) => cb(0))
    expect(scrollToY).not.toHaveBeenCalled()
  })

  it('re-seats a deep link once, even when onDone fires twice', () => {
    const target = document.createElement('section')
    target.id = 'sc-stage'
    Object.defineProperty(target, 'offsetTop', { value: 4321 })
    document.body.append(target)
    window.history.replaceState(null, '', '/#sc-stage')
    render(<HomeLoader />)
    captured?.()
    captured?.()
    queue.forEach((cb) => cb(0))
    expect(scrollToY).toHaveBeenCalledTimes(1)
    expect(scrollToY).toHaveBeenCalledWith(4321, { immediate: true })
    target.remove()
  })

  it('resolves hash targets safely', () => {
    expect(hashTarget('')).toBeNull()
    expect(hashTarget('#nope')).toBeNull()
    expect(hashTarget('#%E0%A4%A')).toBeNull()
  })
})
