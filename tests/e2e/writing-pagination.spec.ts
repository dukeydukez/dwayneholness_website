import { test, expect, type APIRequestContext } from "@playwright/test"

/**
 * /writing pages must be crawlable without JavaScript: Google only follows real links.
 * These tests read the raw HTML the server sends, the way a crawler first sees it.
 */

async function html(request: APIRequestContext, path: string) {
  const res = await request.get(path)
  return { status: res.status(), body: await res.text() }
}

const articleLinks = (body: string) =>
  new Set([...body.matchAll(/href="\/writing\/([a-z0-9-]+)"/g)].map((m) => m[1]))

const pageLinks = (body: string) =>
  new Set([...body.matchAll(/href="\/writing\?page=(\d+)"/g)].map((m) => Number(m[1])))

test.describe("writing pagination", () => {
  test.skip(({ isMobile }) => isMobile, "server HTML is the same on every viewport")

  test("page 1 links to the other pages with real URLs", async ({ request }) => {
    const { status, body } = await html(request, "/writing")
    expect(status).toBe(200)
    expect(pageLinks(body).has(2)).toBe(true)
    expect(articleLinks(body).size).toBe(5)
  })

  test("every article in the sitemap is reachable from /writing by plain links", async ({ request }) => {
    const sitemap = (await html(request, "/sitemap.xml")).body
    const inSitemap = new Set([...sitemap.matchAll(/\/writing\/([a-z0-9-]+)<\/loc>/g)].map((m) => m[1]))
    expect(inSitemap.size).toBeGreaterThan(10)

    const reached = new Set<string>()
    const seen = new Set<number>([1])
    const queue = [1]
    while (queue.length > 0) {
      const n = queue.shift()!
      const { status, body } = await html(request, n === 1 ? "/writing" : `/writing?page=${n}`)
      expect(status, `page ${n}`).toBe(200)
      articleLinks(body).forEach((slug) => reached.add(slug))
      pageLinks(body).forEach((p) => {
        if (!seen.has(p)) {
          seen.add(p)
          queue.push(p)
        }
      })
    }

    const missing = [...inSitemap].filter((slug) => !reached.has(slug))
    expect(missing).toEqual([])
  })

  test("page 2 shows different articles and declares its own canonical", async ({ request }) => {
    const one = articleLinks((await html(request, "/writing")).body)
    const { status, body } = await html(request, "/writing?page=2")
    expect(status).toBe(200)
    const two = articleLinks(body)
    expect(two.size).toBe(5)
    expect([...two].some((slug) => one.has(slug))).toBe(false)
    expect(body).toContain('<link rel="canonical" href="https://dwayneholness.com/writing?page=2"/>')
  })

  test("page 1 canonical is plain /writing", async ({ request }) => {
    const { body } = await html(request, "/writing")
    expect(body).toContain('<link rel="canonical" href="https://dwayneholness.com/writing"/>')
  })

  test("a page past the end is a 404, junk falls back to page 1", async ({ request }) => {
    expect((await html(request, "/writing?page=999")).status).toBe(404)
    const junk = await html(request, "/writing?page=abc")
    expect(junk.status).toBe(200)
    expect(articleLinks(junk.body)).toEqual(articleLinks((await html(request, "/writing")).body))
  })
})
