import { describe, expect, it } from "vitest"
import { noEmDash } from "./noEmDash"

describe("noEmDash", () => {
  it("turns a spaced em dash into a comma", () => {
    expect(noEmDash("Why you started — and what changed?")).toBe("Why you started, and what changed?")
  })

  it("turns an unspaced em dash into a comma", () => {
    expect(noEmDash("guide—not advise")).toBe("guide, not advise")
  })

  it("turns a title separator at the start of a list item into a colon", () => {
    expect(noEmDash("1. Hidden Proof — You never shared it.")).toBe("1. Hidden Proof: You never shared it.")
  })

  it("leaves text without em dashes alone", () => {
    expect(noEmDash("Plain text, nothing to change.")).toBe("Plain text, nothing to change.")
  })

  it("never leaves a doubled comma or a space before punctuation", () => {
    expect(noEmDash("Ready —, go")).toBe("Ready, go")
    expect(noEmDash("End —.")).toBe("End.")
  })

  it("keeps paragraph and line breaks", () => {
    expect(noEmDash("Para one ends —\n\nPara two")).toBe("Para one ends\n\nPara two")
    expect(noEmDash("Line one\n— Line two")).toBe("Line one\nLine two")
  })

  it("leaves commas that were already in the text alone", () => {
    expect(noEmDash("Well, ...maybe — ok")).toBe("Well, ...maybe, ok")
  })

  it("does not double up punctuation", () => {
    expect(noEmDash("1. Title: — x")).toBe("1. Title: x")
    expect(noEmDash("Why? — yes")).toBe("Why? yes")
    expect(noEmDash("wait —")).toBe("wait")
  })

  it("reads a number range as a range", () => {
    expect(noEmDash("From 2020—2024 we grew")).toBe("From 2020 to 2024 we grew")
  })

  it("handles several dashes on one line", () => {
    expect(noEmDash("1. A — b — c")).toBe("1. A: b, c")
  })

  it("leaves en dashes and hyphens alone", () => {
    expect(noEmDash("5–10 people, a well-known story — told")).toBe("5–10 people, a well-known story, told")
  })
})
