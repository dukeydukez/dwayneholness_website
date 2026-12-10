import { describe, expect, it } from 'vitest'
import { nextSpeed, stepShuttle } from './shuttle'

describe('nextSpeed', () => {
  it('L plays forward and doubles up to 8x', () => {
    expect(nextSpeed(0, 'l')).toBe(1)
    expect(nextSpeed(1, 'l')).toBe(2)
    expect(nextSpeed(8, 'l')).toBe(8)
  })
  it('L from reverse drops to 1x forward', () => {
    expect(nextSpeed(-2, 'l')).toBe(1)
  })
  it('J reverses and doubles negatively', () => {
    expect(nextSpeed(0, 'j')).toBe(-1)
    expect(nextSpeed(-4, 'j')).toBe(-8)
  })
  it('K stops', () => {
    expect(nextSpeed(3, 'k')).toBe(0)
  })
})

describe('stepShuttle', () => {
  it('does not stop forward play on the first frame at the top', () => {
    expect(stepShuttle(0, 1, 0, 1000)).toEqual({ y: 0, speed: 1 })
  })
  it('caps dt at 0.05 s', () => {
    expect(stepShuttle(0, 2, 1, 1000).y).toBe(0.05 * 2 * 48)
  })
  it('stops at the top when travelling in reverse', () => {
    expect(stepShuttle(10, -8, 0.05, 1000)).toEqual({ y: 0, speed: 0 })
  })
  it('stops at the bottom when travelling forward', () => {
    expect(stepShuttle(990, 8, 0.05, 1000)).toEqual({ y: 1000, speed: 0 })
  })
})
