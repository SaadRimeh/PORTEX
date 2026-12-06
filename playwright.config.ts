import { defineConfig, devices } from '@playwright/test';
const localBrowserChannel = process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : undefined);
export default defineConfig({ testDir: './e2e', fullyParallel: false, retries: process.env.CI ? 2 : 0, reporter: 'html', use: { baseURL: process.env.PORTEX_BASE_URL ?? 'http://localhost:5173', trace: 'on-first-retry' }, projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], ...(localBrowserChannel ? { channel: localBrowserChannel } : {}) } }] });
