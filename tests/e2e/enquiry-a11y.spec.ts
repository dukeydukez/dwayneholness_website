import { test, expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

/**
 * Enquiry form accessibility, WCAG 2.2 AA: automated rules (axe), keyboard order, visible focus with
 * 3:1 contrast, error handling and what a screen reader is told. Runs on desktop and mobile.
 */

const LOADER_KEY = "dh-loader"
const WCAG_22_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]

async function open(page: Page) {
  await page.addInitScript((key) => {
    try {
      window.sessionStorage.setItem(key, "1")
    } catch {
      /* storage blocked */
    }
  }, LOADER_KEY)
  await page.goto("/")
  await expect(page.locator("html")).not.toHaveClass(/is-loading/)
  const form = page.locator("form.export")
  await form.scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  return form
}

async function axeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).include("form.export").withTags(WCAG_22_AA).analyze()
  return results.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id} (${v.impact}) ${n.target.join(" ")} :: ${n.failureSummary?.split("\n").slice(1).join(" ").trim()}`),
  )
}

/** The focused element, its focus ring (radios draw it on the next span) and the ring's contrast against what is behind it. */
async function focusInfo(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return null
    const ringHost = el instanceof HTMLInputElement && el.type === "radio" ? (el.nextElementSibling as HTMLElement) : el
    const cs = getComputedStyle(ringHost)
    const hasRing = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    // The outline sits outside the element (offset), so compare against the parent's opaque background.
    let node: HTMLElement | null = ringHost.parentElement
    let bg = "rgb(255, 255, 255)"
    while (node) {
      const b = getComputedStyle(node).backgroundColor
      const parts = rgb(b)
      if (parts.length >= 3 && (parts.length === 3 || parts[3] > 0.9)) {
        bg = b
        break
      }
      node = node.parentElement
    }
    const [l1, l2] = [lum(rgb(cs.outlineColor)), lum(rgb(bg))].sort((a, b) => b - a)
    const name = el.getAttribute("name") ?? el.getAttribute("aria-label") ?? el.tagName.toLowerCase()
    const value = el instanceof HTMLInputElement && el.type === "radio" ? `=${el.value}` : ""
    return { id: `${el.tagName.toLowerCase()}[${name}${value}]`, hasRing, contrast: Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100 }
  })
}

test("axe WCAG 2.2 AA: no violations on the form", async ({ page }) => {
  await open(page)
  expect(await axeViolations(page)).toEqual([])
})

test("keyboard: logical order, one stop per radio group, visible focus at 3:1", async ({ page }) => {
  const form = await open(page)
  await form.locator('input[name="format"]:checked').focus()
  const stops = []
  for (let i = 0; i < 8; i++) {
    const info = await focusInfo(page)
    if (!info || !(await form.evaluate((f) => f.contains(document.activeElement)))) break
    stops.push(info)
    await page.keyboard.press("Tab")
  }
  console.log("[tab order]\n  " + stops.map((s) => `${s.id} ring=${s.hasRing} contrast=${s.contrast}`).join("\n  "))
  expect(stops.map((s) => s.id.replace(/=.*\]/, "]"))).toEqual([
    "input[format]",
    "input[name]",
    "input[org]",
    "input[email]",
    "input[when]",
    "textarea[notes]",
    "button[button]",
  ])
  for (const s of stops) {
    expect.soft(s.hasRing, `${s.id} focus ring`).toBe(true)
    expect.soft(s.contrast, `${s.id} focus ring contrast`).toBeGreaterThanOrEqual(3)
  }
})

test("keyboard: arrow keys change the radio choice", async ({ page }) => {
  const form = await open(page)
  const first = form.locator('input[name="format"]').first()
  await first.focus()
  await page.keyboard.press("ArrowRight")
  const checked = await form.locator('input[name="format"]:checked').getAttribute("value")
  expect(checked).not.toBe(await first.getAttribute("value"))
})

test("errors: focus moves to the first bad field, which is marked and described, and status is announced", async ({ page }) => {
  const form = await open(page)
  await page.route("**/api/enquiry", (route) => route.fulfill({ status: 500, body: "{}" }))
  await form.locator('input[name="email"]').fill("not-an-email")
  await form.locator("button.export__go").focus()
  await page.keyboard.press("Enter")

  const name = form.locator('input[name="name"]')
  await expect(name).toBeFocused()
  await expect(name).toHaveAttribute("aria-invalid", "true")
  const described = await name.getAttribute("aria-describedby")
  expect(described).toBeTruthy()
  await expect(page.locator(`#${described}`)).not.toBeEmpty()
  await expect(form.locator('input[name="email"]')).toHaveAttribute("aria-invalid", "true")
  await expect(form.locator('[role="status"]')).not.toBeEmpty()
  console.log(`[status] ${await form.locator('[role="status"]').textContent()}`)
  console.log(`[name error] ${await page.locator(`#${described}`).textContent()}`)

  expect(await axeViolations(page)).toEqual([])
})

test("screen reader: what each control announces", async ({ page }) => {
  const form = await open(page)
  const tree = await form.ariaSnapshot()
  console.log("[aria tree]\n" + tree)
  await expect(form.getByRole("textbox", { name: "file name (your name)" })).toBeVisible()
  await expect(form.getByRole("textbox", { name: "source (company or organization)" })).toBeVisible()
  await expect(form.getByRole("textbox", { name: "destination (your email)" })).toBeVisible()
  // The hidden half must not show on screen.
  for (const hint of await form.locator(".export__label .sr-only").all()) {
    expect(await hint.boundingBox().then((b) => (b ? b.width * b.height : 0))).toBeLessThanOrEqual(1)
  }
  await expect(form.getByRole("button", { name: /\S/ }).last()).toBeVisible()
})
