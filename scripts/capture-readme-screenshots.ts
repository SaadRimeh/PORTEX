import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const baseUrl = process.env.PORTEX_BASE_URL ?? 'http://localhost:5173';
const outputDirectory = resolve('docs', 'images');
await mkdir(outputDirectory, { recursive: true });

const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });

try {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel('Username').fill('admin');
  await page.getByLabel('Password').fill('PortexDemo2026!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: /Maritime operations at a glance/i }).waitFor();
  await page.screenshot({ path: resolve(outputDirectory, 'dashboard.png'), fullPage: true });

  await page.goto(`${baseUrl}/yard`);
  await page.getByRole('heading', { name: /Yard/i }).waitFor();
  await page.screenshot({ path: resolve(outputDirectory, 'yard-map.png'), fullPage: true });

  await page.goto(`${baseUrl}/berths`);
  await page.getByRole('heading', { name: /Berth/i }).waitFor();
  await page.screenshot({ path: resolve(outputDirectory, 'berth-schedule.png'), fullPage: true });
} finally {
  await browser.close();
}

console.log(`README screenshots written to ${outputDirectory}`);
