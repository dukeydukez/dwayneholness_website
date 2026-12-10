import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'

vi.mock('@/lib/edit/useScroll', () => ({ useScrollFrame: () => {}, useMeasure: () => {} }))

import { Scenes } from './Scenes'
import { SCENES } from '@/lib/edit/scenes'

const mm = (fine: boolean, reduced = false) => {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduce') ? reduced : q.includes('pointer: fine') ? fine : false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

class FakeImage {
  static all: FakeImage[] = []
  complete = false
  naturalWidth = 0
  private _src = ''
  constructor() {
    FakeImage.all.push(this)
  }
  get src() {
    return this._src
  }
  set src(v: string) {
    this._src = v
  }
}

const move = (el: Element, clientX: number) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('pointermove', { clientX, bubbles: true }))
  })

describe('Scenes', () => {
  beforeEach(() => {
    FakeImage.all = []
    vi.stubGlobal('Image', FakeImage)
    mm(true)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('renders four scenes with titles and hrefs from SCENES', () => {
    const { container } = render(<Scenes />)
    expect(container.querySelector('#sc-scenes')).toHaveAttribute('data-clip', 'Scenes')
    const links = container.querySelectorAll('a.scene__media')
    expect(links).toHaveLength(4)
    SCENES.forEach((s, i) => {
      expect(links[i]).toHaveAttribute('href', s.href)
      expect(links[i]).toHaveAttribute('data-cursor', 'scrub')
      expect(screen.getAllByText(s.title).length).toBe(2)
    })
  })

  it('title swap span repeats the title (aria-hidden)', () => {
    const { container } = render(<Scenes />)
    container.querySelectorAll('.swap').forEach((h) => {
      const b = h.querySelector('.swap__b')!
      expect(b).toHaveAttribute('aria-hidden', 'true')
      expect(b.textContent).toBe(h.querySelector('.swap__a')!.textContent)
    })
  })

  const setup = () => {
    const utils = render(<Scenes />)
    const a = utils.container.querySelector('a[data-scrub="hodan"]') as HTMLElement
    a.getBoundingClientRect = () => ({ left: 0, width: 100, top: 0, right: 100, bottom: 50, height: 50, x: 0, y: 0, toJSON: () => ({}) })
    const rec = a.querySelector('.grade__rec') as HTMLImageElement
    const log = a.querySelector('.grade__log') as HTMLImageElement
    return { a, rec, log, ...utils }
  }

  it('keeps the still until the frame has loaded', () => {
    const { a, rec } = setup()
    const before = rec.getAttribute('src')
    act(() => {
      a.dispatchEvent(new MouseEvent('pointerenter'))
    })
    move(a, 45)
    expect(rec.getAttribute('src')).toBe(before)
  })

  it('swaps to frame 5 at x=0.45 once loaded, and restores the still on leave', () => {
    const { a, rec, log } = setup()
    const still = rec.getAttribute('src')!
    act(() => {
      a.dispatchEvent(new MouseEvent('pointerenter'))
    })
    FakeImage.all.forEach((f) => {
      f.complete = true
      f.naturalWidth = 1280
    })
    move(a, 45)
    expect(rec.getAttribute('src')).toBe('/images/edit/scrub/hodan/05.jpg')
    expect(log.getAttribute('src')).toBe('/images/edit/scrub/hodan/05.jpg')
    expect(a).toHaveClass('is-scrubbing')
    expect(a.querySelector('.scrub__tc')!.textContent).toBe('00:13:47:14')
    act(() => {
      a.dispatchEvent(new MouseEvent('pointerleave'))
    })
    expect(rec.getAttribute('src')).toBe(still)
    expect(log.getAttribute('src')).toBe(still)
    expect(a).not.toHaveClass('is-scrubbing')
  })

  it('no scrub listeners on coarse pointers; IntersectionObserver grading instead', () => {
    mm(false)
    const observed: Element[] = []
    const opts: IntersectionObserverInit[] = []
    class IO {
      constructor(_cb: IntersectionObserverCallback, o?: IntersectionObserverInit) {
        opts.push(o ?? {})
      }
      observe(el: Element) {
        observed.push(el)
      }
      disconnect() {}
      unobserve() {}
      takeRecords() {
        return []
      }
    }
    vi.stubGlobal('IntersectionObserver', IO)
    const { container } = render(<Scenes />)
    const a = container.querySelector('a[data-scrub="hodan"]') as HTMLElement
    act(() => {
      a.dispatchEvent(new MouseEvent('pointerenter'))
    })
    expect(a).not.toHaveClass('is-scrubbing')
    expect(FakeImage.all).toHaveLength(0)
    expect(observed).toHaveLength(4)
    expect(opts[0].rootMargin).toBe('-35% 0px -35% 0px')
    expect(screen.getAllByText('log · scroll to grade')).toHaveLength(4)
  })

  it('shows the graded state under reduced motion', () => {
    mm(true, true)
    const { container } = render(<Scenes />)
    expect(container.querySelectorAll('.scene.is-graded')).toHaveLength(4)
  })
})
