import { expect, test } from '@playwright/test';

test('the app loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Walk the Plot');
  await expect(page.getByRole('heading', { level: 1, name: 'Walk to move the story.' })).toBeVisible();
});
