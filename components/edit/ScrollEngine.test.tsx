import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'

const lenisInstances: Array<{
  raf: ReturnType<typeof vi.fn>
  destroy: ReturnType<typeof vi.fn>
  scrollTo: ReturnType<typeof vi.fn>
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
  resize: ReturnType<typeof vi.fn>
  dimensions: { resize: ReturnType<typeof vi.fn> }
  scroll: number
}> = []
const LenisCtor = vi.fn()

vi.mock('lenis', () => ({
  default: class {
    raf = vi.fn()
    destroy = vi.fn()
    scrollTo = vi.fn()
    start = vi.fn()
    stop = vi.fn()
    resize = vi.fn()
    dimensions = { resize: vi.fn() }
    scroll = 120
    constructor(opts: unknown) {
      LenisCtor(opts)
      lenisInstances.push(this)
    }
  },
}))

import { ScrollEngine } from './ScrollEngine'
import {
  useScrollFrame,
  useMeasure,
  scrollToY,
  scrollToEl,
  lockScroll,
} from '@/lib/edit/useScroll'

let queue: Array<(t: number) => void> = []
const flushFrame = (t = 16) =>
  act(() => {
    const q = queue
    queue = []
    q.forEach((cb) => cb(t))
  })

function mockMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: reduce && q.includes('reduce'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

function Probe({
  onFrame,
  onMeasure,
}: {
  onFrame: (s: { y: number; vh: number; vw: number; max: number }) => void
  onMeasure: () => void
}) {
  useScrollFrame(onFrame)
  useMeasure(onMeasure)
  return null
}

beforeEach(() => {
  queue = []
  lenisInstances.length = 0
  LenisCtor.mockClear()
  mockMotion(false)
  vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => {
    queue.push(cb)
    return queue.length
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    queue = []
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('ScrollEngine', () => {
  it('calls frame subscribers once per frame with y and max', () => {
    const onFrame = vi.fn()
    render(
      <ScrollEngine>
        <Probe onFrame={onFrame} onMeasure={() => {}} />
      </ScrollEngine>,
    )
    flushFrame()
    expect(onFrame).toHaveBeenCalledTimes(1)
    const s = onFrame.mock.calls[0][0]
    expect(s.y).toBe(120)
    expect(typeof s.max).toBe('number')
    expect(s.max).toBeGreaterThanOrEqual(1)
    expect(s.vh).toBe(window.innerHeight)
    expect(lenisInstances[0].raf).toHaveBeenCalledWith(16)
    flushFrame()
    expect(onFrame).toHaveBeenCalledTimes(2)
  })

  it('unsubscribes on unmount', () => {
    const onFrame = vi.fn()
    const { unmount } = render(
      <ScrollEngine>
        <Probe onFrame={onFrame} onMeasure={() => {}} />
      </ScrollEngine>,
    )
    flushFrame()
    unmount()
    flushFrame()
    expect(onFrame).toHaveBeenCalledTimes(1)
    expect(lenisInstances[0].destroy).toHaveBeenCalled()
  })

  it('re-measures on resize, before frame callbacks', () => {
    const order: string[] = []
    render(
      <ScrollEngine>
        <Probe onFrame={() => order.push('frame')} onMeasure={() => order.push('measure')} />
      </ScrollEngine>,
    )
    expect(order).toEqual(['measure'])
    flushFrame()
    order.length = 0
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    flushFrame()
    expect(order).toEqual(['measure', 'frame'])
  })

  it('refreshes Lenis dimensions (not lenis.resize) after each measure pass', () => {
    const order: string[] = []
    render(
      <ScrollEngine>
        <Probe onFrame={() => {}} onMeasure={() => order.push('measure')} />
      </ScrollEngine>,
    )
    const lenis = lenisInstances[0]
    lenis.dimensions.resize.mockImplementation(() => order.push('dimensions'))
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    flushFrame()
    expect(order).toEqual(['measure', 'measure', 'dimensions'])
    expect(lenis.resize).not.toHaveBeenCalled()
  })

  it('uses native scroll under reduced motion', () => {
    mockMotion(true)
    const onFrame = vi.fn()
    const el = document.createElement('div')
    const scrollIntoView = vi.fn()
    el.scrollIntoView = scrollIntoView
    render(
      <ScrollEngine>
        <Probe onFrame={onFrame} onMeasure={() => {}} />
      </ScrollEngine>,
    )
    expect(LenisCtor).not.toHaveBeenCalled()
    flushFrame()
    expect(onFrame).toHaveBeenCalledTimes(1)
    scrollToEl(el)
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant' })
  })

  it('routes helpers through Lenis and is safe before mount', () => {
    const el = document.createElement('div')
    el.scrollIntoView = vi.fn()
    const winScroll = vi.fn()
    vi.stubGlobal('scrollTo', winScroll)
    expect(() => {
      scrollToY(10)
      scrollToEl(el)
      lockScroll(true)
      lockScroll(false)
    }).not.toThrow()
    expect(winScroll).toHaveBeenCalledWith({ top: 10, behavior: 'instant' })
    render(<ScrollEngine>{null}</ScrollEngine>)
    const l = lenisInstances[0]
    scrollToY(300, { immediate: true })
    expect(l.scrollTo).toHaveBeenCalledWith(300, { immediate: true, force: true })
    scrollToEl(el)
    expect(l.scrollTo).toHaveBeenLastCalledWith(
      el,
      expect.objectContaining({ duration: 1.6, easing: expect.any(Function) }),
    )
    lockScroll(true)
    expect(l.stop).toHaveBeenCalled()
    lockScroll(false)
    expect(l.start).toHaveBeenCalled()
  })

  it('a throwing frame subscriber does not stop others or later ticks', () => {
    const reportError = vi.fn()
    vi.stubGlobal('reportError', reportError)
    let thrown = false
    const bad = vi.fn(() => {
      if (!thrown) {
        thrown = true
        throw new Error('boom')
      }
    })
    const good = vi.fn()
    render(
      <ScrollEngine>
        <Probe onFrame={bad} onMeasure={() => {}} />
        <Probe onFrame={good} onMeasure={() => {}} />
      </ScrollEngine>,
    )
    flushFrame()
    expect(good).toHaveBeenCalledTimes(1)
    expect(reportError).toHaveBeenCalledTimes(1)
    flushFrame()
    expect(bad).toHaveBeenCalledTimes(2)
    expect(good).toHaveBeenCalledTimes(2)
  })

  it('lockScroll hard-locks overflow, restores on unlock and on unmount', () => {
    document.documentElement.style.overflow = 'auto'
    const { unmount } = render(<ScrollEngine>{null}</ScrollEngine>)
    lockScroll(true)
    expect(document.documentElement.style.overflow).toBe('hidden')
    lockScroll(false)
    expect(document.documentElement.style.overflow).toBe('auto')
    lockScroll(true)
    unmount()
    expect(document.documentElement.style.overflow).toBe('auto')
    document.documentElement.style.overflow = ''
  })

  it('a remount does not start locked', () => {
    const a = render(<ScrollEngine>{null}</ScrollEngine>)
    lockScroll(true)
    a.unmount()
    render(<ScrollEngine>{null}</ScrollEngine>)
    expect(document.documentElement.style.overflow).toBe('')
  })
})
