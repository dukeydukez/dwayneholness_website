import { describe, expect, it } from "vitest"
import { isFilteredView, parseWritingView, writingHref, writingPageHref } from "./writingPages"

describe("parseWritingView", () => {
  it("defaults to page 1 of the plain list", () => {
    expect(parseWritingView({})).toEqual({ page: 1, tag: null, sort: "recent" })
  })

  it("reads page, a known tag and popular sort", () => {
    expect(parseWritingView({ page: "3", tag: "Filmmaking", sort: "popular" })).toEqual({
      page: 3,
      tag: "Filmmaking",
      sort: "popular",
    })
  })

  it("falls back on junk: bad page numbers, unknown tags and sorts", () => {
    for (const page of ["0", "-2", "1.5", "abc"]) {
      expect(parseWritingView({ page }).page).toBe(1)
    }
    expect(parseWritingView({ tag: "Nope" }).tag).toBeNull()
    expect(parseWritingView({ sort: "oldest" }).sort).toBe("recent")
  })

  it("takes the first value of a repeated param", () => {
    expect(parseWritingView({ page: ["2", "5"] }).page).toBe(2)
  })
})

describe("writingHref", () => {
  it("leaves defaults out, so page 1 is just /writing", () => {
    expect(writingPageHref(1)).toBe("/writing")
    expect(writingPageHref(2)).toBe("/writing?page=2")
  })

  it("keeps tag and sort on pager links", () => {
    expect(writingHref({ tag: "Brand Strategy", sort: "popular", page: 2 })).toBe(
      "/writing?tag=Brand+Strategy&sort=popular&page=2"
    )
  })
})

describe("isFilteredView", () => {
  it("is true only when a tag or popular sort is applied", () => {
    expect(isFilteredView({ page: 3, tag: null, sort: "recent" })).toBe(false)
    expect(isFilteredView({ page: 1, tag: "Filmmaking", sort: "recent" })).toBe(true)
    expect(isFilteredView({ page: 1, tag: null, sort: "popular" })).toBe(true)
  })
})
