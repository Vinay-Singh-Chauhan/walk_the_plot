import { expect, test } from '@playwright/test';
import { failApi, openReview } from './helpers';

test('edits, confirms and deletes drafts', async ({ page }) => {
  await openReview(page);
  await expect(page.getByText('2 to review')).toBeVisible();

  const card = (title: string) => page.getByRole('article').filter({ has: page.getByRole('heading', { name: title }) });
  await card('Pothole draft').getByRole('button', { name: 'Edit' }).click();
  const editor = page.getByRole('dialog');
  await editor.getByRole('button', { name: 'Garbage' }).click();
  await editor.getByRole('textbox', { name: /Short note/ }).fill('Next to the blue gate');
  await editor.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(card('Garbage draft').getByText('Next to the blue gate')).toBeVisible();

  await card('Garbage draft').getByRole('button', { name: 'Confirm report' }).click();
  await expect(page.getByText('1 confirmed')).toBeVisible();

  await card('Broken streetlight draft').getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete draft' }).click();
  await expect(card('Broken streetlight draft')).toHaveCount(0);
  await expect(card('Garbage report')).toBeVisible();
  await expect(page.getByText('0 to review')).toBeVisible();
});

test('a report changed elsewhere is explained, then confirmed', async ({ page }) => {
  await failApi(page, { method: 'PATCH', url: /\/reports\//, status: 409, code: 'STALE_VERSION' });
  await openReview(page);
  const confirm = page.getByRole('button', { name: 'Confirm report' }).first();
  await confirm.click();
  await expect(page.getByText('This draft changed elsewhere. Refresh and check again.')).toBeVisible();
  await confirm.click();
  await expect(page.getByText('1 confirmed')).toBeVisible();
});

test('writes, edits and copies a complaint, then goes back', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openReview(page);
  await page.getByRole('button', { name: 'Confirm report' }).first().click();
  await page.getByRole('button', { name: 'Draft complaint' }).click();
  await expect(page).toHaveURL(/\/complaint\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Write complaint' }).click();
  const text = page.getByRole('textbox');
  await expect(text).toHaveValue(/large pothole/);
  await text.fill('Please repair the pothole by the gate.');
  await page.getByRole('button', { name: 'Copy text' }).click();
  await expect(page.getByText('Complaint copied. Ready to paste.')).toBeVisible();
  expect(await page.evaluate<string>('navigator.clipboard.readText()')).toBe('Please repair the pothole by the gate.');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL('/review');
});

test('review survives a refresh and keeps the walk token out of the page address and local storage', async ({
  page,
}) => {
  await openReview(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pothole draft' })).toBeVisible();
  expect(page.url()).not.toContain('token');
  expect(await page.evaluate<string>('JSON.stringify({ ...localStorage })')).not.toContain('mock-walk-token');
});
