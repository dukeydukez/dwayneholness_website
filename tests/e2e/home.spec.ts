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
    // The Loader decides on mount; once the scroll engine has run a frame it would already be in the DOM.
    await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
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
  await form.locator('input[name="format"][value="speaking"]').check({ force: true })
  await form.locator(".export__go").click()
  await expect(form.locator(".export__status")).toHaveText("exported · on its way to Dwayne", { timeout: 8000 })
  expect(body).not.toBeNull()
  expect(body).toMatchObject({ format: "speaking", name: "Test Visitor", email: "test@example.com", when: "This quarter" })

  // After the form resets, the radios must agree with what the next export sends.
  const checked = (name: string) =>
    form.locator(`input[name="${name}"]`).evaluateAll((els) =>
      (els as HTMLInputElement[]).filter((e) => e.checked).map((e) => e.value),
    )
  // Format is a store-backed choice and survives the reset; exactly one radio shows it.
  const formatAfter = await checked("format")
  expect(formatAfter).toEqual(["speaking"])
  expect(await checked("when")).toEqual(["This quarter"])
  await expect(form.locator(".export__go")).toBeEnabled({ timeout: 8000 })
  body = null
  await form.locator('input[name="name"]').fill("Second Visitor")
  await form.locator('input[name="email"]').fill("second@example.com")
  await form.locator(".export__go").click()
  await expect.poll(() => body).not.toBeNull()
  expect(body).toMatchObject({ format: formatAfter[0], when: "This quarter" })
})

test.describe("Review Focus: scroll restore, deep links and resize", () => {
  const settle = (page: Page) =>
    page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))

  test("reload mid-page keeps the scroll position and shows no loader", async ({ page }) => {
    await skipLoader(page)
    await page.goto("/")
    await ready(page)
    await page.evaluate(() => {
      const el = document.getElementById("sc-edit")!
      window.scrollTo({ top: el.offsetTop, behavior: "instant" })
    })
    await settle(page)
    const before = await page.evaluate(() => window.scrollY)
    expect(before).toBeGreaterThan(1000)
    await page.reload()
    await ready(page)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await settle(page)
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 }).toBeGreaterThan(before - 50)
    const after = await page.evaluate(() => window.scrollY)
    expect(Math.abs(after - before)).toBeLessThanOrEqual(50)
    await expect(page.locator("#loader")).toHaveCount(0)
  })

  test("deep link /#sc-stage seats the section at the top after fonts settle", async ({ page }) => {
    await skipLoader(page)
    await page.goto("/#sc-stage")
    await ready(page)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await expect
      .poll(() => page.evaluate(() => Math.abs(document.getElementById("sc-stage")!.getBoundingClientRect().top)), {
        timeout: 5000,
      })
      .toBeLessThanOrEqual(4)
  })

  test("resizing mid-page re-measures the Timeline clips and the Selects height", async ({ page }) => {
    await skipLoader(page)
    await page.goto("/")
    await ready(page)
    await page.evaluate(() => {
      const el = document.getElementById("sc-scenes")!
      window.scrollTo({ top: el.offsetTop, behavior: "instant" })
    })
    await settle(page)
    const read = () =>
      page.evaluate(() => ({
        clips: Array.from(document.querySelectorAll<HTMLElement>(".timeline .tclip")).map((c) => c.style.left),
        selects: document.getElementById("sc-selects")!.offsetHeight,
      }))
    const before = await read()
    const vp = page.viewportSize()!
    await page.setViewportSize({ width: vp.width < 600 ? 768 : 1024, height: vp.height })
    await expect.poll(async () => (await read()).selects, { timeout: 5000 }).not.toBe(before.selects)
    await expect.poll(async () => (await read()).clips.join(","), { timeout: 5000 }).not.toBe(before.clips.join(","))
    const after = await read()
    expect(after.clips.length).toBe(before.clips.length)
  })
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

test("mobile: timeline clips and bin rows have 44 px touch targets; clips show numbers", async ({ page }) => {
  test.skip(!isMobileProject(), "touch target check")
  await skipLoader(page)
  await page.goto("/")
  await ready(page)
  // The dev server's Next.js badge sits over the timeline at 390 px and takes the edge taps;
  // visitors never see it, so hide it before probing.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" })
  const m = await page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>(".timeline")!.getBoundingClientRect()
    const clips = Array.from(document.querySelectorAll<HTMLElement>(".timeline .tclip"))
    // probe the bar's top and bottom edges above and below each clip's centre
    const hits = clips.map((c) => {
      const r = c.getBoundingClientRect()
      const x = r.left + r.width / 2
      const top = document.elementFromPoint(x, bar.top + 3)?.closest(".tclip") === c
      const bottom = document.elementFromPoint(x, bar.bottom - 3)?.closest(".tclip") === c
      return top && bottom
    })
    const hitH = bar.bottom - 3 - (bar.top + 3)
    const nums = clips.map((c) => {
      const n = c.querySelector<HTMLElement>(".tclip__num")!
      const l = c.querySelector<HTMLElement>(".tclip__label")!
      return { num: getComputedStyle(n).display !== "none" ? n.textContent : null, label: getComputedStyle(l).display }
    })
    const rows = Array.from(document.querySelectorAll<HTMLElement>("#sc-hero .clip")).map((c) => c.getBoundingClientRect().height)
    return { hits, hitH, nums, rows }
  })
  expect(m.hits.every(Boolean)).toBe(true)
  expect(m.hitH).toBeGreaterThanOrEqual(44)
  m.nums.forEach((n, i) => {
    expect(n.num).toBe(String(i + 1).padStart(2, "0"))
    expect(n.label).toBe("none")
  })
  m.rows.forEach((h) => expect(h).toBeGreaterThanOrEqual(44))
})
