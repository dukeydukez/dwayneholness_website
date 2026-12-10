import { describe, it, expect, vi, afterEach } from "vitest"
import { log } from "./log"

afterEach(() => vi.restoreAllMocks())

describe("log", () => {
  it("writes structured JSON for errors", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    log.error("boom", { code: 7 })
    const parsed = JSON.parse(spy.mock.calls[0][0] as string)
    expect(parsed).toMatchObject({ level: "error", msg: "boom", code: 7 })
  })
  it("writes structured JSON for info without context", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {})
    log.info("hello")
    expect(JSON.parse(spy.mock.calls[0][0] as string)).toMatchObject({ level: "info", msg: "hello" })
  })
})
