import { getTimes } from "suncalc"

export type Theme = "dark" | "light"

/**
 * Light between sunrise and sunset, dark otherwise.
 * suncalc 2 returns null for sunrise/sunset on polar days and nights and flags them instead.
 * utcOffset is minutes east of UTC, so the calendar day matches the visitor's.
 */
export function themeFromSun(now: Date, lat: number, lng: number, utcOffset: number): Theme {
  const { sunrise, sunset, alwaysUp } = getTimes(now, lat, lng, 0, utcOffset)
  if (!sunrise || !sunset) return alwaysUp ? "light" : "dark"
  return now >= sunrise && now <= sunset ? "light" : "dark"
}
