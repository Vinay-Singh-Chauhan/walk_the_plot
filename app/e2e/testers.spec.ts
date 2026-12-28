import { expect, test } from '@playwright/test';

test('a visitor signs up for the closed test on Google Play', async ({ page }) => {
  await page.goto('/download?lang=en');
  await page.getByLabel('Google account email').fill('asha@example.com');
  await page.getByRole('button', { name: 'Sign up to test' }).click();
  await expect(page.getByRole('heading', { name: 'Thanks, you are signed up' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open the Google Play test page' })).toBeVisible();
});

test('the form is in the visitor’s language and fits the screen', async ({ page }) => {
  await page.goto('/download?lang=ta');
  await expect(page.getByLabel('Google அக்கவுண்ட் ஈமெயில்')).toBeVisible();
  const overflow = await page.evaluate<number>('document.documentElement.scrollWidth - innerWidth');
  expect(overflow).toBeLessThanOrEqual(0);
});
