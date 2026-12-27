import { expect, test } from '@playwright/test';
import { expectNoSidewaysScroll, openReview, withoutMotionSensor } from './helpers';

test('every permission can be denied and safety must be confirmed', async ({ page }) => {
  await withoutMotionSensor(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start walking' }).click();
  for (const name of ['Allow motion', 'Allow microphone', 'Allow location']) {
    await page.getByRole('button', { name }).click();
    await expect(page.getByRole('button', { name })).toHaveCount(0);
  }
  await expect(page.getByText('Blocked', { exact: true })).toHaveCount(3);
  await page.getByRole('button', { name: 'Continue without access' }).click();
  await expect(page.getByText('Traffic first, Tara second.')).toBeVisible();
  const start = page.getByRole('button', { name: 'Start the case' });
  await expect(start).toBeDisabled();
  await page.getByRole('checkbox').check();
  await start.click();
  await expect(page).toHaveURL('/walk');
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
});

test('pause, resume and end work during a walk', async ({ page }) => {
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Start walking' }).click();
  await page.getByRole('button', { name: 'Walk', exact: true }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Walk paused' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume from here' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'End', exact: true }).click();
  await page.getByRole('button', { name: 'End and review' }).click();
  await expect(page).toHaveURL('/review');
});

test('pages fit a 360 px phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['/', '/map', '/download', '/demo']) {
    await page.goto(path);
    await expect(page.getByRole('heading').or(page.getByRole('button')).first()).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
  await openReview(page);
  await expectNoSidewaysScroll(page);
});
