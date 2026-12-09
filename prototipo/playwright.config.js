import { defineConfig, devices } from '@playwright/test';

// Uncle: E2E dos fluxos críticos do protótipo. Sobe o Vite sozinho.
// CHROME_PATH permite usar um Chrome já instalado; sem ele, use `npx playwright install chromium`.
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    video: process.env.PW_VIDEO === 'off' ? 'off' : 'retain-on-failure',
    viewport: { width: 1440, height: 950 },
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 950 } } }],
  webServer: { command: 'npm start', url: 'http://localhost:5173', reuseExistingServer: true, timeout: 60_000 },
});
