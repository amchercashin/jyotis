import { defineConfig } from '@playwright/test';

/**
 * State-safety E2E suite.
 *
 * Locally it uses the installed Google Chrome (`channel: 'chrome'`) so no
 * browser download is required. CI runs the Playwright-managed Chromium
 * (`pnpm exec playwright install --with-deps chromium`) or set
 * `PW_CHANNEL=chromium` to test that path locally. WebKit is not covered.
 */
const useSystemChrome = !process.env.CI && process.env.PW_CHANNEL !== 'chromium';
const e2ePort = Number(process.env.E2E_PORT ?? 5179);
const baseURL = `http://127.0.0.1:${e2ePort}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL,
    ...(useSystemChrome ? { channel: 'chrome' as const } : {}),
    headless: true,
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write'],
  },
  webServer: {
    // Use a dedicated strict port and never reuse an arbitrary dev server:
    // otherwise E2E can silently test another worktree's code on 5173.
    command: `pnpm --filter @jyotish/web exec vite --host 127.0.0.1 --port ${e2ePort} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
