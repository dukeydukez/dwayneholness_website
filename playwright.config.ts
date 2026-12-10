import { defineConfig, devices } from "@playwright/test"

const REDUCED_SPEC = /reduced-motion\.spec\.ts/

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://localhost:3000" },
  projects: [
    { name: "desktop", testIgnore: REDUCED_SPEC, use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "mobile",
      testIgnore: REDUCED_SPEC,
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: "reduced-motion",
      testMatch: REDUCED_SPEC,
      use: { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" },
    },
  ],
  webServer: {
    command: "npm run dev:next",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
