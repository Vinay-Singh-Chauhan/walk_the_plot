import { expect, test } from '@playwright/test';
import { expectNoSidewaysScroll, withoutMotionSensor } from './helpers';

test('a look can be changed on the start screen and during a walk, and survives a refresh', async ({ page }) => {
  await withoutMotionSensor(page);
  await page.goto('/');
  const look = page.getByRole('button', { name: 'Change the look. Now: Morning' });
  await expect(look).toBeInViewport({ ratio: 1 });
  await expect(look).toHaveText('Look');
  await look.click();
  await page.getByRole('button', { name: /^Dusk/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dusk');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dusk');

  await page.goto('/demo');
  await page.getByRole('button', { name: 'Start walking' }).click();
  await page.getByRole('button', { name: 'Change the look. Now: Dusk' }).click();
  for (const [name, id] of [
    ['Indian comic', 'comic'],
    ['Pre-dawn', 'predawn'],
  ]) {
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', id);
    await expectNoSidewaysScroll(page);
  }
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.wtp-street')).toHaveAttribute('data-walking', 'true');
});
