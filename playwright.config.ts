import { defineConfig, devices } from "@playwright/test"

const REDUCED_SPEC = /reduced-motion\.spec\.ts/
const TURNSTILE_SPEC = /turnstile\.spec\.ts/
const ISOLATED_SPECS = [REDUCED_SPEC, TURNSTILE_SPEC]

/** Second dev server for the Turnstile spec, with its own build dir so it does not fight the default server's lock. */
const TURNSTILE_PORT = 3100

/**
 * Cloudflare's published always-pass test keys (public test values, not secrets):
 * https://developers.cloudflare.com/turnstile/troubleshooting/testing/
 */
const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA"
const TURNSTILE_TEST_SECRET_KEY = "1x0000000000000000000000000000000AA"

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://localhost:3000" },
  projects: [
    { name: "desktop", testIgnore: ISOLATED_SPECS, use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "mobile",
      testIgnore: ISOLATED_SPECS,
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: "reduced-motion",
      testMatch: REDUCED_SPEC,
      use: { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" },
    },
    {
      name: "turnstile",
      testMatch: TURNSTILE_SPEC,
      use: { baseURL: `http://localhost:${TURNSTILE_PORT}`, viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: "npm run dev:next",
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `npx next dev -p ${TURNSTILE_PORT}`,
      url: `http://localhost:${TURNSTILE_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_DIST_DIR: ".next/e2e-turnstile",
        NEXT_PUBLIC_TURNSTILE_SITE_KEY: TURNSTILE_TEST_SITE_KEY,
        TURNSTILE_SECRET_KEY: TURNSTILE_TEST_SECRET_KEY,
      },
    },
  ],
})
