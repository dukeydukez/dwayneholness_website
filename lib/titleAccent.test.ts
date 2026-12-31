import { describe, expect, it } from "vitest"
import { getAllArticles } from "./articles"
import { hasTitleAccent } from "./titleAccent"

describe("hasTitleAccent", () => {
  it("accepts one marked key word or phrase", () => {
    expect(hasTitleAccent("Grants Are the Second *Engine*")).toBe(true)
    expect(hasTitleAccent("The 9-to-5 is the\n*Riskiest Bet You Can Make*")).toBe(true)
  })

  it("rejects a title with no marker", () => {
    expect(hasTitleAccent("Nothing Is Wrong With You")).toBe(false)
  })

  it("rejects an empty or unclosed marker", () => {
    expect(hasTitleAccent("Broken ** title")).toBe(false)
    expect(hasTitleAccent("Half *open title")).toBe(false)
  })
})

describe("published articles", () => {
  it("every title marks its key word for the gold accent", () => {
    const missing = getAllArticles()
      .filter((a) => !hasTitleAccent(a.title))
      .map((a) => a.slug)
    expect(missing).toEqual([])
  })
})
