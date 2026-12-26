import { expect, test } from '@playwright/test';
import { failApi } from './helpers';

test('shows confirmed reports and filters them', async ({ page }) => {
  await page.goto('/map');
  await expect(page.getByRole('heading', { name: 'Street reports map' })).toBeVisible();
  const cards = page.getByRole('heading', { name: /^Issue: / });
  await expect(cards.first()).toBeVisible();
  const all = await cards.count();
  await page.getByRole('button', { name: 'Pothole', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Issue: Broken streetlight' })).toHaveCount(0);
  expect(await cards.count()).toBeLessThanOrEqual(all);
  await expect(page.getByText('Demo walk reports never appear on this map.')).toBeVisible();
});

test('says when reports could not load and reloads them', async ({ page }) => {
  await failApi(page, { method: 'GET', url: /\/reports\?bbox=/, status: 500, code: 'INTERNAL_ERROR' });
  await page.goto('/map');
  await expect(page.getByText('Could not load map reports')).toBeVisible();
  await expect(page.getByText('No confirmed reports here yet')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reload map' }).click();
  await expect(page.getByRole('heading', { name: /^Issue: / }).first()).toBeVisible();
});

test('keeps loaded reports when the connection drops', async ({ page, context }) => {
  await page.goto('/map');
  await expect(page.getByRole('heading', { name: /^Issue: / }).first()).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('You are offline')).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Issue: / }).first()).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText('You are offline')).toHaveCount(0);
});

test('settles instead of asking the server again and again', async ({ page }) => {
  let calls = 0;
  page.on('request', (request) => {
    if (request.url().includes('/reports?bbox=')) calls += 1;
  });
  await page.goto('/map');
  await expect(page.getByRole('heading', { name: /^Issue: / }).first()).toBeVisible();
  await page.waitForTimeout(3000);
  const settled = calls;
  await page.waitForTimeout(1500);
  expect(calls).toBe(settled);
  expect(calls).toBeLessThanOrEqual(4);
});
