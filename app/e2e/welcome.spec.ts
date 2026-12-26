import { expect, test } from '@playwright/test';
import { failApi } from './helpers';

test('offers the walk, the desk demo and the Android app', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try at your desk' })).toBeVisible();
  await page.getByRole('button', { name: 'Get the Android app' }).click();
  await expect(page).toHaveURL('/download');
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('remembers the chosen language', async ({ page }) => {
  await page.goto('/?lang=en');
  await page.getByRole('button', { name: 'Hinglish (हिन्दी)' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi-IN');
});

test('starts a walk, and browser back returns to the start', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start walking' }).click();
  await expect(page).toHaveURL('/permissions');
  await expect(page.getByRole('heading', { name: 'Allow access to walk' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
});

test('offers a story language that exists when the chosen one has none', async ({ page }) => {
  await failApi(page, { method: 'POST', url: /\/walks$/, status: 400, code: 'LANGUAGE_NOT_AVAILABLE' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start walking' }).click();
  await page.getByRole('button', { name: 'Continue · Hinglish (हिन्दी)' }).click();
  await expect(page.getByRole('heading', { name: 'Allow access to walk' })).toBeVisible();
});

test('a failed start says so and can be retried', async ({ page }) => {
  await failApi(page, { method: 'POST', url: /\/walks$/, status: 500, code: 'INTERNAL_ERROR' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start walking' }).click();
  await expect(page.getByRole('alert')).toHaveText(/Something went wrong/);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page).toHaveURL('/permissions');
});

for (const path of ['/nowhere', '/walk', '/permissions', '/complaint/not-an-id']) {
  test(`${path} without a live walk goes to the start`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
  });
}
