const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const

function monthName(raw: string): string | null {
  const hit = MONTHS.find((m) => m.toLowerCase() === raw.toLowerCase())
  return hit ?? null
}

/**
 * Display a stored date in the site style "Month Day, Year" (e.g. "November 6, 2026").
 * Source strings stay as written in content ("6 November 2026, 9:00 AM"); any time is dropped.
 * Month-only ("March 2026") and year-only values pass through, and unknown shapes are returned unchanged.
 */
export function formatDisplayDate(raw: string): string {
  const datePart = raw.replace(/,\s*\d{1,2}:\d{2}\s*(am|pm)?\s*$/i, "").trim()

  const dayFirst = datePart.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/)
  if (dayFirst) {
    const month = monthName(dayFirst[2])
    if (month) return `${month} ${Number(dayFirst[1])}, ${dayFirst[3]}`
  }

  const monthFirst = datePart.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/)
  if (monthFirst) {
    const month = monthName(monthFirst[1])
    if (month) return `${month} ${Number(monthFirst[2])}, ${monthFirst[3]}`
  }

  const monthOnly = datePart.match(/^([A-Za-z]+)\s+(\d{4})$/)
  if (monthOnly) {
    const month = monthName(monthOnly[1])
    if (month) return `${month} ${monthOnly[2]}`
  }

  return raw
}
