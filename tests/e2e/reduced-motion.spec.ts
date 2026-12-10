import { test, expect, type Page } from "@playwright/test"

async function skipLoader(page: Page) {
  await page.addInitScript(() => {
    try {
      window.sessionStorage.setItem("dh-loader", "1")
    } catch {
      /* storage blocked */
    }
  })
}

test("loader shows last frame instantly", async ({ page }) => {
  await page.goto("/")
  const loader = page.locator("#loader")
  await expect(loader).toBeVisible()
  await expect(page.locator("html")).toHaveClass(/is-dailies/)
  await expect(loader.locator(".dailies__img")).toHaveAttribute("src", /\/images\/edit\/flipbook\/20\.jpg$/)
  await expect(loader).toHaveCount(0, { timeout: 3000 })
})

test("multicam does not cut in 6 s", async ({ page }) => {
  await skipLoader(page)
  await page.goto("/")
  await expect(page.locator(".timeline .tclip").first()).toBeAttached()
  const stage = page.locator("#sc-stage .multicam")
  await stage.scrollIntoViewIfNeeded()
  const pgm = stage.locator(".pgm__img")
  const before = await pgm.getAttribute("src")
  const liveBefore = await stage.locator(".angle.is-live").getAttribute("aria-label")
  await page.waitForTimeout(6000)
  expect(await pgm.getAttribute("src")).toBe(before)
  expect(await stage.locator(".angle.is-live").getAttribute("aria-label")).toBe(liveBefore)
})

test("all V.O. words lit", async ({ page }) => {
  await skipLoader(page)
  await page.goto("/")
  await expect(page.locator(".timeline .tclip").first()).toBeAttached()
  const words = page.locator("#sc-vo .cue__text .w")
  const total = await words.count()
  expect(total).toBeGreaterThan(0)
  await expect(page.locator("#sc-vo .cue__text .w.on")).toHaveCount(total)
})
