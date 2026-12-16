import { describe, expect, it } from "vitest"
import { themeFromSun } from "./sunTheme"

const TORONTO = { lat: 43.65, lng: -79.38, utcOffset: -300 }
const SVALBARD = { lat: 78.22, lng: 15.65 }

describe("themeFromSun", () => {
  it("is light at midday in Toronto", () => {
    const noon = new Date("2026-12-16T17:00:00Z") // 12:00 EST
    expect(themeFromSun(noon, TORONTO.lat, TORONTO.lng, TORONTO.utcOffset)).toBe("light")
  })

  it("is dark at night in Toronto", () => {
    const night = new Date("2026-12-17T03:00:00Z") // 22:00 EST
    expect(themeFromSun(night, TORONTO.lat, TORONTO.lng, TORONTO.utcOffset)).toBe("dark")
  })

  it("is dark during polar night, when the sun never rises", () => {
    const winter = new Date("2026-12-16T11:00:00Z")
    expect(themeFromSun(winter, SVALBARD.lat, SVALBARD.lng, 60)).toBe("dark")
  })

  it("is light during polar day, when the sun never sets", () => {
    const summer = new Date("2026-06-21T23:00:00Z")
    expect(themeFromSun(summer, SVALBARD.lat, SVALBARD.lng, 120)).toBe("light")
  })
})
