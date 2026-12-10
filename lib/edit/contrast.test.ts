import { describe, expect, it } from "vitest"
import { contrastRatio } from "./contrast"
import { TOKENS } from "./tokens"

describe("contrastRatio", () => {
  it("measures black on white as 21", () => {
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 1)
  })

  it.each([
    ["paper", "bar"],
    ["paper", "graphite"],
    ["paperDim", "bar"],
    ["paperDim", "graphite"],
    ["redInk", "paper"],
    ["ink", "paper"],
  ] as const)("%s on %s meets AA text (4.5)", (fg, bg) => {
    expect(contrastRatio(TOKENS[fg], TOKENS[bg])).toBeGreaterThanOrEqual(4.5)
  })

  it("white on redInk meets AA text", () => {
    expect(contrastRatio("#ffffff", TOKENS.redInk)).toBeGreaterThanOrEqual(4.5)
  })

  it("red on paper fails AA text, which is why redInk exists", () => {
    expect(contrastRatio(TOKENS.red, TOKENS.paper)).toBeLessThan(4.5)
  })
})
