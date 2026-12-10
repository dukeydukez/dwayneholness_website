import { describe, it, expect } from "vitest"
import { formatDisplayDate } from "./dates"

describe("formatDisplayDate", () => {
  it("renders day-first dates as Month Day, Year", () => {
    expect(formatDisplayDate("6 November 2026")).toBe("November 6, 2026")
    expect(formatDisplayDate("1 December 2025")).toBe("December 1, 2025")
  })

  it("drops a trailing time in any casing", () => {
    expect(formatDisplayDate("6 November 2026, 9:00 AM")).toBe("November 6, 2026")
    expect(formatDisplayDate("2 May 2026, 1:08pm")).toBe("May 2, 2026")
  })

  it("keeps month-only and year-only dates as written", () => {
    expect(formatDisplayDate("March 2026")).toBe("March 2026")
    expect(formatDisplayDate("2022")).toBe("2022")
  })

  it("capitalizes the month and accepts already US-ordered input", () => {
    expect(formatDisplayDate("4 october 2022")).toBe("October 4, 2022")
    expect(formatDisplayDate("November 6, 2026")).toBe("November 6, 2026")
  })

  it("returns unrecognized strings unchanged", () => {
    expect(formatDisplayDate("Spring 2026")).toBe("Spring 2026")
    expect(formatDisplayDate("")).toBe("")
  })
})
