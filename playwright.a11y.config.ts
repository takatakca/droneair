import { defineConfig } from "@playwright/test";

const viewports = [
  { name: "chromium-320", width: 320, height: 568 },
  { name: "chromium-375", width: 375, height: 667 },
  { name: "chromium-768", width: 768, height: 1024 },
  { name: "chromium-1440", width: 1440, height: 900 },
];

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 7_500 },
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:3000",
    browserName: "chromium",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: viewports.map((viewport) => ({
    name: viewport.name,
    use: { viewport: { width: viewport.width, height: viewport.height } },
  })),
});
