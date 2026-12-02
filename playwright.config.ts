import { defineConfig, devices } from 'playwright/test';

// End-to-end tests run against the production build (dist/) served by `vite preview`.
//
// By default Playwright uses its own managed Chromium. Set PDFCUT_CHROMIUM_PATH (and optionally
// PDFCUT_CHROMIUM_ARGS, space separated) to run against a different Chromium build, for example a
// system or container build when the managed download is not available.
const executablePath = process.env.PDFCUT_CHROMIUM_PATH || undefined;
const extraArgs = (process.env.PDFCUT_CHROMIUM_ARGS ?? '').split(' ').filter(Boolean);

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    launchOptions: { executablePath, args: ['--no-sandbox', ...extraArgs] },
  },
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
