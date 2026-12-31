import { expect, test } from '@playwright/test';
import { expectNoSidewaysScroll } from './helpers';

test('sign in, back up, stay signed in, sign out and delete', async ({ page }) => {
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page.getByText('Signed in as walker@example.com')).toBeVisible();
  await expect(page.getByText('Backed up', { exact: true })).toBeVisible();
  await page.getByLabel('Your height (cm)').fill('172');
  await page.getByLabel('Your height (cm)').blur();
  await expect(page.getByText('Backed up', { exact: true })).toBeVisible();
  await expectNoSidewaysScroll(page);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page.getByLabel('Your height (cm)')).toHaveValue('172');

  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete account' }).click();
  await expect(page.getByText('Your account is deleted.')).toBeVisible();
  await expect(page.getByLabel('Your height (cm)')).toHaveValue('172');
});
