import { expect, test } from '@playwright/test';
import { expectNoSidewaysScroll, failApi } from './helpers';

test('offers the walk, the desk demo and the Android app', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try at your desk' })).toBeVisible();
  await page.getByRole('button', { name: 'Get the Android app' }).click();
  await expect(page).toHaveURL('/download');
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('remembers the chosen language and loads its texts', async ({ page }) => {
  await page.goto('/?lang=en');
  await page.getByRole('button', { name: 'Change the language. Now: English' }).click();
  await expect(page.getByRole('dialog').locator('[data-locale]')).toHaveCount(11);
  await page.locator('[data-locale="ta"]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ta-IN');
  await expect(page.getByText('காணாமல் போன மணி')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ta-IN');
  await expect(page.getByText('காணாமல் போன மணி')).toBeVisible();
});

test('solving a case opens the next one', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Case 1 of 5/ }).click();
  await expect(page.locator('[data-case="ulti-ghadi"]')).toBeDisabled();
  await page.evaluate(() => localStorage.setItem('wtp.cases', '["gayab-ghanti"]'));
  await page.reload();
  await page.getByRole('button', { name: /^Case 2 of 5/ }).click();
  await expect(page.locator('[data-case="sookha-fawwara"]')).toBeDisabled();
  await page.locator('[data-case="gayab-ghanti"]').click();
  await expect(page.getByRole('button', { name: /^Case 1 of 5: The Missing Bell/ })).toBeVisible();
});

test('every language fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const lang of ['en', 'hi', 'bn', 'gu', 'kn', 'ml', 'mr', 'od', 'pa', 'ta', 'te']) {
    await page.goto(`/?lang=${lang}`);
    await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${lang === 'od' ? 'or' : lang}-`));
    await expectNoSidewaysScroll(page);
  }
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
  await page.getByRole('button', { name: 'Continue · हिन्दी' }).click();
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
