import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 60_000,
  reporter: [["list"], ["junit", { outputFile: "reports/playwright.xml" }]],
  outputDir: "reports/playwright",
  use: { baseURL: "http://127.0.0.1:5179", timezoneId: "Asia/Kolkata" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "uv run --locked python tests/serve_browser.py",
      cwd: "../backend",
      env: { PYTHONPATH: "." },
      url: "http://127.0.0.1:8011/health/ready",
    },
    {
      command:
        "npm exec -- vite preview --host 127.0.0.1 --port 5179 --strictPort",
      env: { VYBE_API_TARGET: "http://127.0.0.1:8011" },
      url: "http://127.0.0.1:5179",
    },
  ],
});
