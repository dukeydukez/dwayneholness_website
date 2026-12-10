import { describe, it, expect } from 'vitest'
import { SCENES, scrubIndex, scrubTc, scrubFrameSrc } from './scenes'

describe('scrubIndex', () => {
  it('maps pointer position to frame index', () => {
    expect(scrubIndex(0)).toBe(0)
    expect(scrubIndex(0.999)).toBe(9)
    expect(scrubIndex(1)).toBe(9)
    expect(scrubIndex(0.45)).toBe(4)
    expect(scrubIndex(-3)).toBe(0)
  })
})

describe('scrubTc', () => {
  it('uses the middle 84% of the film', () => {
    expect(scrubTc(0, 1807)).toBe('00:02:24:13')
  })
})

describe('SCENES', () => {
  it('holds four scenes with the spec durations and hrefs', () => {
    expect(SCENES.map((s) => [s.key, s.durSec, s.href])).toEqual([
      ['hodan', 1807, '/work/hodans-story'],
      ['csa', 145, '/work'],
      ['ctc', 123, '/work'],
      ['lcbo', 30, '/work/lcbo-spirit-of-sustainability'],
    ])
  })
  it('builds zero-padded frame paths', () => {
    expect(scrubFrameSrc('csa', 9)).toBe('/images/edit/scrub/csa/10.jpg')
  })
})
