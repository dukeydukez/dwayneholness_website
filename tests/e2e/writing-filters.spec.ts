import { test, expect, type APIRequestContext } from "@playwright/test"

/**
 * The tag filter and sort live in the URL, so Back, reload and shared links all
 * land on the view the reader saw. Filtered views stay out of Google's index.
 */

async function html(request: APIRequestContext, path: string) {
  const res = await request.get(path)
  return { status: res.status(), body: await res.text() }
}

const articleLinks = (body: string) =>
  [...body.matchAll(/href="\/writing\/([a-z0-9-]+)"/g)].map((m) => m[1])

test.describe("writing filters", () => {
  test.skip(({ isMobile }) => isMobile, "same behaviour on every viewport")

  test("a tag in the URL filters the server HTML and is marked pressed", async ({ request }) => {
    const { status, body } = await html(request, "/writing?tag=Filmmaking")
    expect(status).toBe(200)
    expect(body).toMatch(/aria-pressed="true"[^>]*>Filmmaking</)
    expect(articleLinks(body)).not.toEqual(articleLinks((await html(request, "/writing")).body))
  })

  test("filtered views point Google at /writing and are not indexed", async ({ request }) => {
    for (const path of ["/writing?tag=Filmmaking", "/writing?sort=popular"]) {
      const { body } = await html(request, path)
      expect(body, path).toContain('<link rel="canonical" href="https://dwayneholness.com/writing"/>')
      expect(body, path).toMatch(/<meta name="robots" content="noindex, follow"\/>/)
    }
    const plain = (await html(request, "/writing?page=2")).body
    expect(plain).not.toContain("noindex")
  })

  test("an unknown tag or sort falls back to the plain list", async ({ request }) => {
    const plain = articleLinks((await html(request, "/writing")).body)
    expect(articleLinks((await html(request, "/writing?tag=Nope")).body)).toEqual(plain)
    expect(articleLinks((await html(request, "/writing?sort=junk")).body)).toEqual(plain)
  })

  test("Back after picking a tag restores the unfiltered page", async ({ page, request }) => {
    const pageThree = articleLinks((await html(request, "/writing?page=3")).body)

    await page.goto("/writing?page=3")
    await page.getByRole("button", { name: "Filmmaking", exact: true }).click()
    await expect(page).toHaveURL(/[?&]tag=Filmmaking/)
    await expect(page.getByRole("button", { name: "Filmmaking", exact: true })).toHaveAttribute("aria-pressed", "true")

    await page.goBack()
    await expect(page).toHaveURL(/\/writing\?page=3$/)
    await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByRole("button", { name: "Filmmaking", exact: true })).toHaveAttribute("aria-pressed", "false")
    // The filtered rows fade out (AnimatePresence) before they leave the DOM.
    const shown = () =>
      page.locator('a[href^="/writing/"]').evaluateAll((els) =>
        els.map((el) => (el.getAttribute("href") ?? "").replace("/writing/", "")),
      )
    await expect.poll(shown).toEqual(pageThree)
  })

  test("pager links keep the active tag", async ({ request }) => {
    const { body } = await html(request, "/writing?tag=Entrepreneurship")
    expect(body).toMatch(/href="\/writing\?tag=Entrepreneurship&amp;page=2"/)
  })
})
