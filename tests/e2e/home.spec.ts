import { test, expect, type Page } from "@playwright/test"

const LOADER_KEY = "dh-loader"
/** Loader runs 1 s of leader plus 20 frames at 15 fps (2.33 s); allow scheduling slack. */
const LOADER_BUDGET_MS = 2500
const SLACK_MS = 1500

/** Mark the intro as seen for this context so the page opens straight on the hero. */
async function skipLoader(page: Page) {
  await page.addInitScript((key) => {
    try {
      window.sessionStorage.setItem(key, "1")
    } catch {
      /* storage blocked */
    }
  }, LOADER_KEY)
}

/** Wait until the scroll engine and Timeline have measured (clips rendered, scroll unlocked). */
async function ready(page: Page) {
  await expect(page.locator(".timeline .tclip").first()).toBeAttached()
  await expect(page.locator("html")).not.toHaveClass(/is-loading/)
}

const isMobileProject = () => test.info().project.name === "mobile"

test.describe("loader", () => {
  test("loader plays once then skips on reload", async ({ page }) => {
    await page.goto("/")
    const loader = page.locator("#loader")
    await expect(loader).toBeVisible()
    await expect(loader).toHaveCount(0, { timeout: LOADER_BUDGET_MS + SLACK_MS * 3 })
    expect(await page.evaluate((k) => sessionStorage.getItem(k), LOADER_KEY)).toBe("1")

    await page.reload()
    await ready(page)
    await page.waitForTimeout(300)
    await expect(page.locator("#loader")).toHaveCount(0)
  })

  test("loader finishes within its 2.5 s budget once mounted", async ({ page }) => {
    await page.goto("/")
    const loader = page.locator("#loader")
    await expect(loader).toBeVisible()
    const shownAt = Date.now()
    await expect(loader).toHaveCount(0, { timeout: LOADER_BUDGET_MS + SLACK_MS })
    expect(Date.now() - shownAt).toBeLessThanOrEqual(LOADER_BUDGET_MS + 400)
  })

  test("?loader=1 forces it", async ({ page }) => {
    await skipLoader(page)
    await page.goto("/")
    await ready(page)
    await expect(page.locator("#loader")).toHaveCount(0)
    await page.goto("/?loader=1")
    await expect(page.locator("#loader")).toBeVisible()
  })

  test("Escape skips it", async ({ page }) => {
    await page.goto("/")
    const loader = page.locator("#loader")
    await expect(loader).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(loader).toHaveCount(0, { timeout: 500 })
    await expect(page.locator("html")).not.toHaveClass(/is-loading/)
  })
})

test("scroll opens letterbox (top bar transform -101% at 62% hero progress)", async ({ page }) => {
  await skipLoader(page)
  await page.goto("/")
  await ready(page)
  await page.evaluate(() => {
    const s = document.getElementById("sc-hero")!
    const len = Math.max(1, s.offsetHeight - window.innerHeight)
    window.scrollTo(0, Math.ceil(s.offsetTop + 0.62 * len))
  })
  // translateY of each bar as a fraction of its own height: top -1.01, bottom +1.01 when fully open.
  // The top bar is display:none under 760 px (as in the preview), so mobile checks the bottom bar only.
  const bars = () =>
    page.evaluate(() => {
      const frac = (sel: string): number | null => {
        const bar = document.querySelector<HTMLElement>(`#sc-hero ${sel}`)
        if (!bar || bar.offsetHeight === 0) return null
        return new DOMMatrixReadOnly(getComputedStyle(bar).transform).m42 / bar.offsetHeight
      }
      return { top: frac(".hero__bar-top"), bot: frac(".hero__bar-bot") }
    })
  await expect.poll(async () => (await bars()).bot, { timeout: 5000 }).toBeCloseTo(1.01, 1)
  const open = await bars()
  expect(Math.abs((open.bot ?? 0) - 1.01)).toBeLessThan(0.02)
  if (isMobileProject()) {
    expect(open.top).toBeNull()
  } else {
    expect(open.top).not.toBeNull()
    expect(Math.abs((open.top ?? 0) + 1.01)).toBeLessThan(0.02)
  }
})

test("L L shuttles forward, K stops", async ({ page }) => {
  await skipLoader(page)
  await page.goto("/")
  await ready(page)
  const readout = page.locator(".timeline__shuttle")
  const y0 = await page.evaluate(() => window.scrollY)
  await page.keyboard.press("l")
  await expect(readout).toHaveText("▶ 1x")
  await page.keyboard.press("l")
  await expect(readout).toHaveText("▶ 2x")
  await page.waitForTimeout(700)
  const y1 = await page.evaluate(() => window.scrollY)
  expect(y1).toBeGreaterThan(y0 + 20)
  await page.keyboard.press("k")
  await expect(readout).toHaveText("")
  await page.waitForTimeout(150)
  const y2 = await page.evaluate(() => window.scrollY)
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => window.scrollY)).toBe(y2)
})

test("drag timeline to 50% lands near the middle", async ({ page }) => {
  await skipLoader(page)
  await page.goto("/")
  await ready(page)
  const box = (await page.locator(".timeline__clips").boundingBox())!
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.1, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.3, y, { steps: 5 })
  await page.mouse.move(box.x + box.width * 0.5, y, { steps: 5 })
  await page.mouse.up()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        return window.scrollY / max
      }),
    )
    .toBeCloseTo(0.5, 1)
})

test("hover Hodan scene at 45% shows frame 05 and a timecode", async ({ page }) => {
  test.skip(isMobileProject(), "hover-scrub is for fine pointers only")
  await skipLoader(page)
  await page.goto("/")
  await ready(page)
  const media = page.locator('#sc-scenes [data-scrub="hodan"]')
  await media.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  const box = (await media.boundingBox())!
  const x = box.x + box.width * 0.45
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  // Frames swap in only once loaded, so keep nudging the pointer inside the 40-50% band.
  await expect
    .poll(
      async () => {
        await page.mouse.move(x + 1, y)
        await page.mouse.move(x, y)
        return media.locator(".grade__rec").getAttribute("src")
      },
      { timeout: 10_000 },
    )
    .toMatch(/\/images\/edit\/scrub\/hodan\/05\.jpg$/)
  const tc = (await media.locator(".scrub__tc").textContent()) ?? ""
  expect(tc).toMatch(/^\d{2}:\d{2}:\d{2}:\d{2}$/)
  expect(tc).not.toBe("00:00:00:00")
})

test("export submits to a mocked /api/enquiry and shows exported", async ({ page }) => {
  await skipLoader(page)
  let body: Record<string, unknown> | null = null
  await page.route("**/api/enquiry", async (route) => {
    body = route.request().postDataJSON()
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) })
  })
  await page.goto("/")
  await ready(page)
  const form = page.locator("form.export")
  await form.scrollIntoViewIfNeeded()
  await form.locator('input[name="name"]').fill("Test Visitor")
  await form.locator('input[name="email"]').fill("test@example.com")
  await form.locator('textarea[name="notes"]').fill("End-to-end check.")
  await form.locator(".export__go").click()
  await expect(form.locator(".export__status")).toHaveText("exported · on its way to Dwayne", { timeout: 8000 })
  expect(body).not.toBeNull()
  expect(body).toMatchObject({ format: "corex", name: "Test Visitor", email: "test@example.com", when: "This quarter" })
})

test("mobile: no horizontal overflow, name does not overlap the face box", async ({ page }) => {
  test.skip(!isMobileProject(), "390 px layout check")
  await skipLoader(page)
  await page.goto("/")
  await ready(page)
  const m = await page.evaluate(() => {
    const name = document.querySelector<HTMLElement>("#sc-hero .hero__name")!
    return {
      scrollW: document.documentElement.scrollWidth,
      vw: window.innerWidth,
      nameBottom: name.getBoundingClientRect().bottom,
      vh: window.innerHeight,
    }
  })
  expect(m.scrollW).toBeLessThanOrEqual(m.vw)
  expect(m.nameBottom).toBeGreaterThan(m.vh * 0.55)
})
