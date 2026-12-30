import { expect, test } from '@playwright/test';
import { expectNoSidewaysScroll, withoutMotionSensor } from './helpers';

test('a free walk with the Walk switch adds its minutes to today', async ({ page }) => {
  await withoutMotionSensor(page);
  // A still street keeps eleven fake minutes from drawing forty thousand frames.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: 'Free walk' }).click();
  await expect(page).toHaveURL('/walk/free');
  await expect(page.getByText("Without the motion sensor, minutes count but steps don't.")).toBeVisible();
  await page.getByRole('button', { name: 'Start free walk' }).click();
  await page.getByRole('button', { name: 'Walk', exact: true }).click();
  // A minute at a time, as a real walk would arrive.
  for (let minute = 0; minute < 11; minute += 1) await page.clock.runFor(60_000);
  await expect(page.getByText('Today counts toward your streak')).toBeVisible();
  await page.getByRole('button', { name: 'End walk' }).click();
  await expect(page.getByRole('heading', { name: 'Walk saved' })).toBeVisible();
  await page.getByRole('button', { name: 'Your walks' }).click();
  await expect(page).toHaveURL('/profile');
  await expect(page.getByText('1-day streak', { exact: true })).toBeVisible();
  await expect(page.getByText('Reminders work in the Android app.').first()).toBeVisible();
});

test('the record is empty before the first walk and fits every screen', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByText('No walks yet.', { exact: false })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await expectNoSidewaysScroll(page);
  await page.goto('/walk/free');
  await expectNoSidewaysScroll(page);
});
