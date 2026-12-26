import { expect, test } from '@playwright/test';
import { withoutMotionSensor } from './helpers';

test('a laptop user with every permission denied finishes the demo', async ({ page, context }) => {
  test.setTimeout(150_000);
  await context.clearPermissions();
  await withoutMotionSensor(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Try at your desk' }).click();
  await expect(page).toHaveURL('/demo');

  const started = Date.now();
  await page.getByRole('button', { name: 'Start walking' }).click();
  await page.getByRole('button', { name: 'Walk', exact: true }).click();

  const comparison = page.getByRole('region', { name: 'One sentence, two results' });
  await expect(comparison).toBeVisible({ timeout: 60_000 });
  await expect(comparison.getByText('What you said')).toBeVisible();
  await expect(comparison.getByText('Story clue')).toBeVisible();
  await expect(comparison.getByText('Report draft')).toBeVisible();
  await expect(comparison.getByText('Demo reports stay off the public map.')).toBeVisible();

  await expect(page.getByRole('heading', { name: 'The bell mystery is solved' })).toBeVisible({ timeout: 90_000 });
  expect(Date.now() - started).toBeLessThan(95_000);
  await expect(page.getByAltText('QR code to open Walk the Plot on a phone')).toBeVisible();

  await page.getByRole('button', { name: 'Review report drafts' }).click();
  await expect(page.getByRole('heading', { name: 'Review your drafts' })).toBeVisible();
});

test('the demo link works on its own', async ({ page }) => {
  await page.goto('/demo');
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
});
