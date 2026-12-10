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

import { VoiceOver } from './VoiceOver'

const setup = (reduced = false) => {
  window.matchMedia = ((q: string) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
  const utils = render(<VoiceOver />)
  const section = utils.container.querySelector('#sc-vo') as HTMLElement
  Object.defineProperty(section, 'offsetTop', { configurable: true, value: 1000 })
  Object.defineProperty(section, 'offsetHeight', { configurable: true, value: 2000 })
  hooks.measure?.()
  const words = Array.from(utils.container.querySelectorAll('.cue__text .w'))
  const lit = () => words.filter((w) => w.classList.contains('on')).length
  return { ...utils, section, words, lit }
}

describe('VoiceOver', () => {
  it('renders the three cues verbatim from the preview', () => {
    const { container } = setup()
    const texts = Array.from(container.querySelectorAll('.cue__text')).map((p) => p.textContent)
    expect(texts).toEqual([
      "I'm a filmmaker first. Strategist and speaker second, because the edit taught me both.",
      'Since 2012, Corex Creative has told stories for more than 150 clients. Founders, families and institutions building something meant to outlast them.',
      "The edit is where a story finds out what it's really about. That's where I live.",
    ])
    expect(container.querySelector('#sc-vo')?.getAttribute('data-clip')).toBe('V.O.')
  })

  it('meta lists 150+, 380+, 27', () => {
    const { container } = setup()
    const dd = Array.from(container.querySelectorAll('dd')).map((d) => d.textContent)
    expect(dd).toEqual(['150+', '380+', '27'])
  })

  it('lit word count = round(progress * total)', () => {
    const { words, lit } = setup()
    const total = words.length
    const vh = 800
    const progress = (y: number) => Math.min(1, Math.max(0, (y + vh * 0.7 - 1000) / (2000 * 0.62)))
    for (const y of [0, 500, 900, 1200, 1500, 5000]) {
      hooks.frame?.({ y, vh, vw: 1200, max: 9000 })
      expect(lit()).toBe(Math.round(progress(y) * total))
    }
    hooks.frame?.({ y: 0, vh, vw: 1200, max: 9000 })
    expect(lit()).toBe(0)
  })

  it('all words lit under reduced motion', () => {
    const { words, lit } = setup(true)
    hooks.frame?.({ y: 0, vh: 800, vw: 1200, max: 9000 })
    expect(lit()).toBe(words.length)
  })
})
