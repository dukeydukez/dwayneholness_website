import { test, expect, type Page } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"

const INNER_PAGES = ["/about", "/work", "/work/hodans-story", "/speaking", "/writing", "/writing/10-frameworks-every-creative-needs-to-build-something-real", "/packages", "/timecapsoul"]

/** Walk the page so scroll-triggered reveals settle at full opacity before axe reads colours. */
async function settle(page: Page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8))
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 60))
    }
    window.scrollTo(0, 0)
  })
  await page.waitForTimeout(1200)
}

async function contrastViolations(page: Page) {
  // .tl-hero-ghost is the aria-hidden backdrop year on /timecapsoul: pure decoration (WCAG 1.4.3 exempt).
  const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).exclude(".tl-hero-ghost").analyze()
  // axe marks text over images, gradients or overlapping layers as "incomplete" (it can't compute a
  // background). Those need a human eye, so they are logged and attached to the report rather than failed:
  // failing on them would flake on media-heavy pages (video posters, timeline wash) whose pixels axe never reads.
  const incomplete = results.incomplete.flatMap((v) =>
    v.nodes.map((n) => `${n.target.join(" ")} :: ${n.any.map((c) => c.message).join(" ")}`),
  )
  if (incomplete.length > 0) {
    const url = page.url()
    test.info().annotations.push({ type: "axe-incomplete", description: `${url}: ${incomplete.length} node(s)` })
    console.log(`[axe incomplete color-contrast] ${url} (${incomplete.length})\n  ${incomplete.slice(0, 15).join("\n  ")}`)
  }
  return results.violations.flatMap((v) =>
    v.nodes.map((n) => `${n.target.join(" ")} :: ${n.failureSummary?.split("\n").slice(1).join(" ").trim()}`),
  )
}

for (const path of INNER_PAGES) {
  test(`reskin ${path}`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)

    // next/font/local names the family after the export ("text"), so match the body
    // against the --f-text face (General Sans, app/fonts.ts) and prove that face loaded.
    const font = await page.evaluate(async () => {
      await document.fonts.ready
      const first = (s: string) => s.split(",")[0].trim().replace(/^["']|["']$/g, "")
      const textFamily = first(getComputedStyle(document.documentElement).getPropertyValue("--f-text"))
      const bodyFamily = first(getComputedStyle(document.body).fontFamily)
      const loaded = Array.from(document.fonts).some(
        (f) => f.family.replace(/^["']|["']$/g, "") === textFamily && f.status === "loaded",
      )
      return { textFamily, bodyFamily, loaded }
    })
    expect(font.textFamily).not.toBe("")
    expect(font.bodyFamily).toBe(font.textFamily)
    expect(font.loaded).toBe(true)

    const interNodes = await page.evaluate(() =>
      Array.from(document.querySelectorAll("*"))
        .filter((el) => /\bInter\b/.test(getComputedStyle(el).fontFamily))
        .map((el) => el.tagName.toLowerCase() + (el.className ? `.${String(el.className).split(" ")[0]}` : "")),
    )
    expect(interNodes).toEqual([])

    await expect(page.locator('[data-theme], button[aria-label*="theme" i]')).toHaveCount(0)

    await expect(page.locator("header.hud")).toHaveCount(1)
    await expect(page.locator("footer.credits")).toHaveCount(1)

    await settle(page)

    // Compare with the configured viewport: on isMobile, Chromium widens innerWidth to fit overflowing content.
    const viewportWidth = page.viewportSize()?.width ?? 0
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(scrollWidth).toBeLessThanOrEqual(viewportWidth)

    expect(await contrastViolations(page)).toEqual([])
  })
}

test("reskin / homepage contrast", async ({ page }) => {
  const response = await page.goto("/")
  expect(response?.status()).toBe(200)
  await page.waitForTimeout(2500)
  await settle(page)
  expect(await contrastViolations(page)).toEqual([])
})
