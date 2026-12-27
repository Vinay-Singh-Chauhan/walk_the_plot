import { expect, test } from '@playwright/test';
import { expectNoSidewaysScroll } from './helpers';

test.use({ storageState: { cookies: [], origins: [] } });

test('a first visit opens on the dark lane, and one tap leads to the case', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Take the case' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start walking' })).toHaveCount(0);
  await expectNoSidewaysScroll(page);
  await page.getByRole('button', { name: 'Take the case' }).click();
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible({ timeout: 10_000 });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
});

test('the language can be changed before the case is taken', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Change the language. Now: English' }).click();
  await page.locator('[data-locale="ta"]').click();
  await expect(page.getByRole('button', { name: 'கேஸை எடுங்க' })).toBeVisible();
});
