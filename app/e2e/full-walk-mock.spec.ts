import { expect, test, type Page } from '@playwright/test';
import { withoutMotionSensor } from './helpers';

/** Denies everything on the way, so the walk runs on the switch and on tapped answers. */
async function startDeniedWalk(page: Page): Promise<void> {
  await withoutMotionSensor(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start walking' }).click();
  for (const name of ['Allow motion', 'Allow microphone', 'Allow location']) {
    await page.getByRole('button', { name }).click();
  }
  await expect(page.getByText('Blocked', { exact: true })).toHaveCount(3);
  await page.getByRole('button', { name: 'Continue without access' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Start the case' }).click();
  await page.getByRole('button', { name: 'Start walking' }).click();
  await page.getByRole('button', { name: 'Walk', exact: true }).click();
}

test('a whole walk with every permission denied ends in review', async ({ page }) => {
  test.setTimeout(180_000);
  await startDeniedWalk(page);

  const pothole = page.locator('[data-clue-choice="POTHOLE"]');
  await expect(pothole).toBeVisible({ timeout: 60_000 });
  await pothole.click();
  await expect(page.getByText('Case notebook')).toBeVisible();

  await expect(page.getByRole('heading', { name: 'The Missing Bell' })).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole('button', { name: 'Go to case 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Review report drafts' }).click();
  await expect(page.getByRole('heading', { name: 'Pothole draft' })).toBeVisible();
});

test('a refresh in the middle offers to resume the walk', async ({ page }) => {
  test.setTimeout(120_000);
  await startDeniedWalk(page);
  await expect(page.locator('[data-clue-choice="CLEAR"]')).toBeVisible({ timeout: 60_000 });

  await page.reload();
  await expect(page).toHaveURL('/');
  await page.getByRole('button', { name: 'Resume walk' }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Start the case' }).click();
  await expect(page).toHaveURL('/walk');
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
});

test('a walk ended offline reaches the server the next time the app opens', async ({ page, context }) => {
  await startDeniedWalk(page);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  // While the story plays the screen shows only Pause; End is in the pause sheet.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'End walk' }).click();
  await page.getByRole('button', { name: 'End and review' }).click();
  await expect(page).toHaveURL('/review');
  await expect(page.getByRole('heading', { name: 'Review your drafts' })).toBeVisible();
  await page.close();

  await context.setOffline(false);
  const reopened = await context.newPage();
  const finish = reopened.waitForRequest((request) => request.method() === 'POST' && /\/finish$/.test(request.url()));
  await reopened.goto('/');
  expect((await finish).postDataJSON()).toMatchObject({ activeSeconds: expect.any(Number), steps: expect.any(Number) });
});
