import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'

type Frame = (s: { y: number; vh: number; vw: number; max: number }) => void
const hooks: { frame: Frame | null; measure: (() => void) | null } = { frame: null, measure: null }
vi.mock('@/lib/edit/useScroll', () => ({
  useScrollFrame: (cb: Frame) => {
    hooks.frame = cb
  },
  useMeasure: (cb: () => void) => {
    hooks.measure = cb
  },
}))

import { Selects } from './Selects'
import { SELECTS } from '@/lib/edit/selects'
import { SCENES } from '@/lib/edit/scenes'

const setup = () => {
  const utils = render(<Selects />)
  const section = utils.container.querySelector('#sc-selects') as HTMLElement
  const track = utils.container.querySelector('.strip__track') as HTMLElement
  const film = utils.container.querySelector('.strip__film') as HTMLElement
  Object.defineProperty(section, 'offsetTop', { configurable: true, value: 1000 })
  Object.defineProperty(track, 'scrollWidth', { configurable: true, value: 5000 })
  window.innerWidth = 1200
  window.innerHeight = 800
  hooks.measure?.()
  return { ...utils, section, track, film }
}

describe('Selects', () => {
  it('renders 12 frames with captions', () => {
    const { container, section } = setup()
    expect(section.getAttribute('data-clip')).toBe('Selects')
    const frames = container.querySelectorAll('.frame')
    expect(frames).toHaveLength(12)
    const first = frames[0]
    expect(first.querySelector('.frame__cap b')?.textContent).toBe("Hodan's Story")
    expect(first.querySelector('.frame__cap span')?.textContent).toBe('cbc short docs')
    expect(first.querySelector('img')?.getAttribute('alt')).toBe("Hodan's Story, cbc short docs")
    expect(frames[3].querySelector('.frame__cap b')?.textContent).toBe('Canadian Tire × MLSE')
    expect(frames[11].querySelector('.frame__cap span')?.textContent).toBe('uganda, 2019')
  })

  it('no Selects frame repeats a Scenes still (frame 1 is a clean production still, not the logo poster)', () => {
    const sceneStills = new Set(SCENES.map((s) => s.still))
    expect(SELECTS.filter((s) => sceneStills.has(s.src))).toEqual([])
    expect(SELECTS[0].src).toBe('/images/edit/stills/hodan-on-location.jpg')
  })

  it('frames are not links and carry no cursor label', () => {
    const { container } = setup()
    expect(container.querySelectorAll('.frame a')).toHaveLength(0)
    expect(container.querySelectorAll('[data-cursor]')).toHaveLength(0)
  })

  it('section height set from measured track width', () => {
    const { section } = setup()
    // dist = 5000 - 1200 + 40 = 3840; height = dist + vh
    expect(section.style.height).toBe('4640px')
  })

  it('translates track by progress * distance', () => {
    const { track, film } = setup()
    hooks.frame?.({ y: 1000 + 1920, vh: 800, vw: 1200, max: 9000 })
    expect(track.style.transform).toBe('translate3d(-1920px,0,0)')
    expect(film.style.getPropertyValue('--sprocket')).toBe(`${-1920 % 34}px`)
    hooks.frame?.({ y: 0, vh: 800, vw: 1200, max: 9000 })
    expect(track.style.transform).toBe('translate3d(0px,0,0)')
    hooks.frame?.({ y: 99999, vh: 800, vw: 1200, max: 99999 })
    expect(track.style.transform).toBe('translate3d(-3840px,0,0)')
  })

  it('resize re-measures strip length', () => {
    const { section, track } = setup()
    hooks.frame?.({ y: 1000 + 1920, vh: 800, vw: 1200, max: 9000 })
    expect(track.style.transform).toBe('translate3d(-1920px,0,0)')
    window.innerWidth = 1000
    window.innerHeight = 700
    Object.defineProperty(track, 'scrollWidth', { configurable: true, value: 6000 })
    hooks.measure?.()
    // dist = 6000 - 1000 + 40 = 5040
    expect(section.style.height).toBe('5740px')
    hooks.frame?.({ y: 1000 + 1920, vh: 700, vw: 1000, max: 9000 })
    expect(track.style.transform).toBe('translate3d(-1920px,0,0)')
    hooks.frame?.({ y: 1000 + 5040, vh: 700, vw: 1000, max: 9000 })
    expect(track.style.transform).toBe('translate3d(-5040px,0,0)')
  })
})
