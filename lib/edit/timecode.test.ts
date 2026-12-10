import { describe, expect, it } from 'vitest'
import { HOUR, easeInOut, letterboxOpen, seqTc, tc } from './timecode'

describe('tc', () => {
  it('formats frames as HH:MM:SS:FF at 24 fps', () => {
    expect(tc(0)).toBe('00:00:00:00')
    expect(tc(24)).toBe('00:00:01:00')
    expect(tc(HOUR)).toBe('01:00:00:00')
    expect(tc(23.9)).toBe('00:00:00:23')
  })
  it('clamps negatives to zero', () => {
    expect(tc(-5)).toBe('00:00:00:00')
  })
})

describe('seqTc', () => {
  it('starts the sequence at 01:00:00:00 and advances 2 px per frame', () => {
    expect(seqTc(0)).toBe('01:00:00:00')
    expect(seqTc(96)).toBe('01:00:02:00')
  })
})

describe('letterboxOpen', () => {
  it('eases from 0 to 1 over the first 62% of progress', () => {
    expect(letterboxOpen(0)).toBe(0)
    expect(letterboxOpen(0.62)).toBe(1)
    expect(letterboxOpen(1)).toBe(1)
    expect(letterboxOpen(0.31)).toBeCloseTo(0.5, 5)
  })
  it('easeInOut is symmetric about the midpoint', () => {
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 5)
  })
})
