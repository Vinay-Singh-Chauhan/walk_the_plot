import { expect, test } from '@playwright/test';

test('a visitor sees how to join the closed test on Google Play', async ({ page }) => {
  await page.goto('/download?lang=en');
  await expect(page.getByRole('link', { name: 'Join the Google Group' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the test page' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open in Google Play' })).toBeVisible();
});

test('the steps are in the visitor’s language and fit the screen', async ({ page }) => {
  await page.goto('/download?lang=ta');
  await expect(page.getByRole('link', { name: 'Google Group-ல சேருங்க' })).toBeVisible();
  const overflow = await page.evaluate<number>('document.documentElement.scrollWidth - innerWidth');
  expect(overflow).toBeLessThanOrEqual(0);
});
