import { test, expect } from '@playwright/test';

async function login(page: import('@playwright/test').Page, username = 'admin') {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill('PortexDemo2026!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /Maritime operations at a glance/i })).toBeVisible();
}

function containerNumber(serial: number): string {
  const body = `RTMU${String(serial).padStart(6, '0')}`;
  const values: Record<string, number> = { A:10,B:12,C:13,D:14,E:15,F:16,G:17,H:18,I:19,J:20,K:21,L:23,M:24,N:25,O:26,P:27,Q:28,R:29,S:30,T:31,U:32,V:34,W:35,X:36,Y:37,Z:38 };
  const sum = [...body].reduce((total, character, index) => total + (values[character] ?? Number(character)) * (2 ** index), 0);
  const remainder = sum % 11;
  return `${body}${remainder === 10 ? 0 : remainder}`;
}

test('admin signs in and sees database-backed control center', async ({ page }) => {
  await login(page);
  await expect(page.getByText('Containers in terminal')).toBeVisible();
});
test('Arabic switches the document to RTL', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('authorized realtime event refreshes a second browser session', async ({ browser }) => {
  const firstContext = await browser.newContext();
  const secondContext = await browser.newContext();
  const first = await firstContext.newPage();
  const second = await secondContext.newPage();
  await Promise.all([login(first), login(second)]);
  await Promise.all([first.goto('/containers'), second.goto('/containers')]);
  await expect(first.getByText('Real-time online')).toBeVisible();
  await expect(second.getByText('Real-time online')).toBeVisible();

  const number = containerNumber(900_000 + Math.floor(Date.now() / 1000) % 99_999);
  await second.getByPlaceholder('Search…', { exact: true }).fill(number);
  await expect(second.getByText('No records match the current filters.')).toBeVisible();
  await first.getByRole('button', { name: 'Register container' }).click();
  await first.getByLabel('ISO 6346 number').fill(number);
  await first.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(first.getByRole('dialog')).not.toBeVisible();
  await expect(second.getByText(number)).toBeVisible({ timeout: 12_000 });

  await firstContext.close();
  await secondContext.close();
});
