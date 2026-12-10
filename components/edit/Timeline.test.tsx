import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

type Frame = (s: { y: number; vh: number; vw: number; max: number }) => void
const hooks: { frame: Frame | null; measure: (() => void) | null } = { frame: null, measure: null }
const scrollToY = vi.fn()
const scrollToEl = vi.fn()
vi.mock('@/lib/edit/useScroll', () => ({
  useScrollFrame: (cb: Frame) => {
    hooks.frame = cb
  },
  useMeasure: (cb: () => void) => {
    hooks.measure = cb
  },
  scrollToY: (...a: unknown[]) => scrollToY(...a),
  scrollToEl: (...a: unknown[]) => scrollToEl(...a),
}))

import { Timeline } from './Timeline'

const SECTIONS: [string, string, number][] = [
  ['sc-hero', 'Title', 0],
  ['sc-vo', 'V.O.', 1000],
  ['sc-roll', 'Roll', 3000],
]
const MAX = 4000

let fixture: HTMLElement

function mountPage(): void {
  fixture = document.createElement('div')
  const main = document.createElement('main')
  for (const [id, label, top] of SECTIONS) {
    const s = document.createElement('section')
    s.id = id
    s.setAttribute('data-clip', label)
    Object.defineProperty(s, 'offsetTop', { configurable: true, value: top })
    const tcEl = document.createElement('span')
    tcEl.setAttribute('data-tc-of', id)
    tcEl.textContent = '01:00:00:00'
    s.appendChild(tcEl)
    main.appendChild(s)
  }
  fixture.appendChild(main)
  document.body.appendChild(fixture)
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: MAX + 800 })
  window.innerHeight = 800
  window.innerWidth = 1200
}

function setMatchMedia(coarse: boolean): void {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: coarse && q.includes('coarse'),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

const setup = () => {
  const utils = render(<Timeline />)
  const clipsWrap = utils.container.querySelector('.timeline__clips') as HTMLElement
  const track = utils.container.querySelector('.timeline__track') as HTMLElement
  clipsWrap.getBoundingClientRect = () =>
    ({ left: 100, width: 1000, top: 0, right: 1100, bottom: 40, height: 40, x: 100, y: 0, toJSON: () => ({}) }) as DOMRect
  Object.defineProperty(clipsWrap, 'offsetWidth', { configurable: true, value: 1000 })
  track.setPointerCapture = vi.fn()
  track.releasePointerCapture = vi.fn()
  track.hasPointerCapture = vi.fn(() => true)
  act(() => hooks.measure?.())
  const readout = utils.container.querySelector('.timeline__shuttle') as HTMLElement
  return { ...utils, clipsWrap, track, readout }
}

const key = (k: string, init: KeyboardEventInit = {}, target: EventTarget = window) =>
  act(() => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...init }))
  })

describe('Timeline', () => {
  beforeEach(() => {
    scrollToY.mockClear()
    scrollToEl.mockClear()
    setMatchMedia(false)
    mountPage()
  })
  afterEach(() => {
    fixture.remove()
    document.documentElement.classList.remove('is-loading')
  })

  it('is a labelled nav with a decorative ruler and playhead', () => {
    const { container } = setup()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
    expect(container.querySelector('.timeline__ruler')).toHaveAttribute('aria-hidden', 'true')
    expect(container.querySelector('.playhead')).toHaveAttribute('aria-hidden', 'true')
  })

  it('builds one clip per section, sized by section offset / max', () => {
    setup()
    const clips = screen.getAllByRole('button')
    expect(clips.map((c) => c.querySelector('.tclip__label')?.textContent)).toEqual(['Title', 'V.O.', 'Roll'])
    expect(screen.getByRole('button', { name: 'Go to V.O.' })).toBeInTheDocument()
    expect(clips[0].style.left).toBe('0%')
    expect(clips[0].style.width).toBe('25%')
    expect(clips[1].style.left).toBe('25%')
    expect(clips[1].style.width).toBe('50%')
    expect(clips[2].style.left).toBe('75%')
    expect(clips[2].style.width).toBe('25%')
  })

  it('each clip carries a two-digit number for narrow screens, hidden from assistive tech', () => {
    setup()
    const clips = screen.getAllByRole('button')
    const nums = clips.map((c) => c.querySelector('.tclip__num'))
    expect(nums.map((n) => n?.textContent)).toEqual(['01', '02', '03'])
    nums.forEach((n) => expect(n).toHaveAttribute('aria-hidden', 'true'))
  })

  it('fills data-tc-of labels with each section start timecode', () => {
    setup()
    // 1000px / 2 px per frame = 500 frames = 20s 20f
    expect(document.querySelector('[data-tc-of="sc-vo"]')?.textContent).toBe('01:00:20:20')
    expect(document.querySelector('[data-tc-of="sc-hero"]')?.textContent).toBe('01:00:00:00')
    // 3000 / 2 = 1500 frames = 62.5s -> 01:01:02:12
    expect(document.querySelector('[data-tc-of="sc-roll"]')?.textContent).toBe('01:01:02:12')
  })

  it('moves the playhead, marks the active clip and shows sequence timecode per frame', () => {
    const { container } = setup()
    act(() => hooks.frame?.({ y: 2000, vh: 800, vw: 1200, max: MAX }))
    const ph = container.querySelector('.playhead') as HTMLElement
    expect(ph.style.transform).toBe('translate3d(500px,0,0)')
    const clips = screen.getAllByRole('button')
    expect(clips[1]).toHaveClass('is-active')
    expect(clips[1]).toHaveAttribute('aria-current', 'true')
    expect(clips[0]).not.toHaveClass('is-active')
    expect(container.querySelector('.timeline__tc span')?.textContent).toBe('01:00:41:16')
  })

  it('clicking a clip scrolls to its section', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Go to Roll' }))
    expect(scrollToEl).toHaveBeenCalledWith(document.getElementById('sc-roll'))
  })

  it('drag > 4 px scrubs (scrollToY immediate) and suppresses the clip click', () => {
    const { track } = setup()
    const clip = screen.getByRole('button', { name: 'Go to Title' })
    fireEvent.pointerDown(clip, { button: 0, pointerId: 1, clientX: 200 })
    fireEvent.pointerMove(clip, { pointerId: 1, buttons: 1, clientX: 203 })
    expect(track.setPointerCapture).not.toHaveBeenCalled()
    expect(scrollToY).not.toHaveBeenCalled()
    fireEvent.pointerMove(clip, { pointerId: 1, buttons: 1, clientX: 600 })
    expect(track.setPointerCapture).toHaveBeenCalledWith(1)
    expect(track).toHaveClass('is-scrubbing')
    // (600 - 100) / 1000 * 4000
    expect(scrollToY).toHaveBeenLastCalledWith(2000, { immediate: true })
    fireEvent.pointerUp(clip, { pointerId: 1, clientX: 600 })
    expect(track).not.toHaveClass('is-scrubbing')
    fireEvent.click(clip)
    expect(scrollToEl).not.toHaveBeenCalled()
  })

  it('a hover with no button held after an outside release does not scrub', () => {
    const { track, container } = setup()
    const ruler = container.querySelector('.timeline__ruler') as HTMLElement
    fireEvent.pointerDown(ruler, { button: 0, buttons: 1, pointerId: 4, clientX: 300 })
    // released off the bar: no pointerup reaches the track
    fireEvent.pointerMove(ruler, { pointerId: 4, buttons: 0, clientX: 700 })
    fireEvent.pointerMove(ruler, { pointerId: 4, buttons: 0, clientX: 900 })
    expect(scrollToY).not.toHaveBeenCalled()
    expect(track.setPointerCapture).not.toHaveBeenCalled()
  })

  it('lost pointer capture ends the scrub', () => {
    const { track, container } = setup()
    const ruler = container.querySelector('.timeline__ruler') as HTMLElement
    fireEvent.pointerDown(ruler, { button: 0, buttons: 1, pointerId: 5, clientX: 300 })
    fireEvent.pointerMove(ruler, { pointerId: 5, buttons: 1, clientX: 400 })
    expect(track).toHaveClass('is-scrubbing')
    fireEvent(track, new PointerEvent('lostpointercapture', { pointerId: 5, bubbles: true }))
    expect(track).not.toHaveClass('is-scrubbing')
    scrollToY.mockClear()
    fireEvent.pointerMove(ruler, { pointerId: 5, buttons: 1, clientX: 800 })
    expect(scrollToY).not.toHaveBeenCalled()
  })

  it('click on ruler parks the playhead there', () => {
    const { container } = setup()
    const ruler = container.querySelector('.timeline__ruler') as HTMLElement
    fireEvent.pointerDown(ruler, { button: 0, pointerId: 2, clientX: 350 })
    fireEvent.pointerUp(ruler, { pointerId: 2, clientX: 350 })
    expect(scrollToY).toHaveBeenCalledWith(1000, { immediate: true })
  })

  it('a plain click on a clip does not park the playhead', () => {
    setup()
    const clip = screen.getByRole('button', { name: 'Go to V.O.' })
    fireEvent.pointerDown(clip, { button: 0, pointerId: 3, clientX: 500 })
    fireEvent.pointerUp(clip, { pointerId: 3, clientX: 500 })
    fireEvent.click(clip)
    expect(scrollToY).not.toHaveBeenCalled()
    expect(scrollToEl).toHaveBeenCalledWith(document.getElementById('sc-vo'))
  })

  it('L, L, L shows "▶ 4x"', () => {
    const { readout } = setup()
    key('l')
    expect(readout.textContent).toBe('▶ 1x')
    key('l')
    key('l')
    expect(readout.textContent).toBe('▶ 4x')
    expect(screen.getByRole('navigation')).toHaveClass('is-shuttling')
  })

  it('K clears the readout', () => {
    const { readout } = setup()
    key('l')
    key('k')
    expect(readout.textContent).toBe('')
    expect(screen.getByRole('navigation')).not.toHaveClass('is-shuttling')
  })

  it('J after L shows "◀ 1x"', () => {
    const { readout } = setup()
    key('l')
    key('j')
    expect(readout.textContent).toBe('◀ 1x')
  })

  it('shuttle advances the page each frame and stops at the end', () => {
    const now = vi.spyOn(performance, 'now')
    const { readout } = setup()
    act(() => hooks.frame?.({ y: 3990, vh: 800, vw: 1200, max: MAX }))
    key('l')
    now.mockReturnValue(1000)
    act(() => hooks.frame?.({ y: 3990, vh: 800, vw: 1200, max: MAX }))
    now.mockReturnValue(1050)
    act(() => hooks.frame?.({ y: 3990, vh: 800, vw: 1200, max: MAX }))
    // 1x = 48 px/s for 0.05 s = 2.4 px
    expect(scrollToY).toHaveBeenLastCalledWith(3992.4, { immediate: true })
    key('l')
    key('l')
    key('l') // 8x = 384 px/s; 0.05 s = 19.2 px, past the end
    now.mockReturnValue(1100)
    act(() => hooks.frame?.({ y: 3992.4, vh: 800, vw: 1200, max: MAX }))
    now.mockReturnValue(1150)
    act(() => hooks.frame?.({ y: 3992.4, vh: 800, vw: 1200, max: MAX }))
    expect(scrollToY).toHaveBeenLastCalledWith(MAX, { immediate: true })
    expect(readout.textContent).toBe('')
    now.mockRestore()
  })

  it('a clip click stops the shuttle', () => {
    const { readout } = setup()
    key('l')
    fireEvent.click(screen.getByRole('button', { name: 'Go to Roll' }))
    expect(readout.textContent).toBe('')
    expect(scrollToEl).toHaveBeenCalled()
  })

  it('yields when something else moves the page', () => {
    const now = vi.spyOn(performance, 'now')
    const { readout } = setup()
    act(() => hooks.frame?.({ y: 500, vh: 800, vw: 1200, max: MAX }))
    key('l')
    now.mockReturnValue(1000)
    act(() => hooks.frame?.({ y: 500, vh: 800, vw: 1200, max: MAX }))
    now.mockReturnValue(1050)
    act(() => hooks.frame?.({ y: 500, vh: 800, vw: 1200, max: MAX }))
    expect(readout.textContent).toBe('▶ 1x')
    scrollToY.mockClear()
    // PageDown / anchor jump
    now.mockReturnValue(1100)
    act(() => hooks.frame?.({ y: 1300, vh: 800, vw: 1200, max: MAX }))
    expect(readout.textContent).toBe('')
    expect(scrollToY).not.toHaveBeenCalled()
    now.mockRestore()
  })

  it('ignores auto-repeat keydowns', () => {
    const { readout } = setup()
    key('l')
    key('l', { repeat: true })
    key('l', { repeat: true })
    expect(readout.textContent).toBe('▶ 1x')
  })

  it('a second measure with new layout updates clips and timecode labels', () => {
    setup()
    const roll = document.getElementById('sc-roll') as HTMLElement
    Object.defineProperty(roll, 'offsetTop', { configurable: true, value: 2000 })
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 8800 })
    act(() => hooks.measure?.())
    const clips = screen.getAllByRole('button')
    // max 8000: tops 0, 1000, 2000
    expect(clips[0].style.width).toBe('12.5%')
    expect(clips[1].style.left).toBe('12.5%')
    expect(clips[1].style.width).toBe('12.5%')
    expect(clips[2].style.left).toBe('25%')
    expect(clips[2].style.width).toBe('75%')
    // 2000 / 2 = 1000 frames = 41s 16f
    expect(document.querySelector('[data-tc-of="sc-roll"]')?.textContent).toBe('01:00:41:16')
  })

  it('ignores shuttle keys inside form fields', () => {
    const { readout } = setup()
    const input = document.createElement('input')
    const textarea = document.createElement('textarea')
    const select = document.createElement('select')
    const editable = document.createElement('div')
    editable.setAttribute('contenteditable', 'true')
    const nested = document.createElement('span')
    editable.appendChild(nested)
    fixture.append(input, textarea, select, editable)
    key('l', {}, input)
    key('l', {}, textarea)
    key('l', {}, select)
    key('j', {}, editable)
    key('l', {}, nested)
    expect(readout.textContent).toBe('')
    act(() => hooks.frame?.({ y: 100, vh: 800, vw: 1200, max: MAX }))
    expect(scrollToY).not.toHaveBeenCalled()
  })

  it('wheel stops the shuttle', () => {
    const { readout } = setup()
    key('l')
    key('l')
    act(() => {
      window.dispatchEvent(new Event('wheel'))
    })
    expect(readout.textContent).toBe('')
  })

  it('ignores keys with meta/ctrl/alt', () => {
    const { readout } = setup()
    key('l', { metaKey: true })
    key('l', { ctrlKey: true })
    key('l', { altKey: true })
    expect(readout.textContent).toBe('')
  })

  it('ignores keys while the loader is up', () => {
    const { readout } = setup()
    document.documentElement.classList.add('is-loading')
    key('l')
    expect(readout.textContent).toBe('')
  })

  it('shows the key hint on fine pointers', () => {
    const { container } = setup()
    expect(container.querySelector('.timeline__keys')).toBeInTheDocument()
  })

  it('no key hint on coarse pointers', () => {
    setMatchMedia(true)
    const { container } = setup()
    expect(container.querySelector('.timeline__keys')).toBeNull()
  })

  it('removes window listeners on unmount', () => {
    const remove = vi.spyOn(window, 'removeEventListener')
    const { unmount } = setup()
    unmount()
    const types = remove.mock.calls.map((c) => c[0])
    expect(types).toEqual(expect.arrayContaining(['keydown', 'wheel', 'touchstart']))
    remove.mockRestore()
  })
})
