import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { okJson } from "./okJson"

const src = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8")

describe("okJson", () => {
  it("parses a 2xx body", async () => {
    expect(await okJson(new Response('{"a":1}', { status: 200 }))).toEqual({ a: 1 })
  })

  it("throws on a non-OK response so callers fall into their error path", async () => {
    await expect(okJson(new Response('{"views":0}', { status: 429 }))).rejects.toThrow("429")
    await expect(okJson(new Response("{}", { status: 500 }))).rejects.toThrow("500")
  })
})

describe("clients handle non-OK API responses", () => {
  it("every API fetch in these components goes through okJson", () => {
    for (const file of [
      "components/DiscoveryChat.tsx",
      "components/ViewCounter.tsx",
      "components/ReactionBar.tsx",
      "app/writing/WritingList.tsx",
    ]) {
      const code = src(file)
      expect(code, file).not.toMatch(/\.then\(\(r\) => r\.json\(\)\)|await res\.json\(\)/)
      expect(code, file).toContain("okJson")
    }
  })

  it("ViewCounter never invents a 0 count when the API fails", () => {
    expect(src("components/ViewCounter.tsx")).not.toContain("setViews(0)")
  })
})

describe("PostHog privacy in the discovery chat", () => {
  it("masks the transcript and the insights report from replays and autocapture", () => {
    const code = src("components/DiscoveryChat.tsx")
    expect(code.match(/data-mask/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    expect(code.match(/className="ph-no-capture"/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
  })
})

describe("discovery chat newsletter opt-in", () => {
  it("has an unticked opt-in checkbox and sends the choice to the server", () => {
    const code = src("components/DiscoveryChat.tsx")
    expect(code).toMatch(/useState\(false\)[^\n]*\/\/ newsletter opt-in/)
    expect(code).toContain('type="checkbox"')
    expect(code).toMatch(/JSON\.stringify\(\{ email: trimmed, messages, newsletter/)
  })
})
