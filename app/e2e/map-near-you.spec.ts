import { expect, test } from '@playwright/test';

const pune = { latitude: 18.5204, longitude: 73.8567 };
const areas = (page: import('@playwright/test').Page) => {
  const seen: number[][] = [];
  page.on('request', (request) => {
    const bbox = new URL(request.url()).searchParams.get('bbox');
    if (bbox) seen.push(bbox.split(',').map(Number));
  });
  return seen;
};
const holdsPune = ([west, south, east, north]: number[]) =>
  east - west < 1 && west < pune.longitude && pune.longitude < east && south < pune.latitude && pune.latitude < north;

test('the map opens near a walker who allowed location', async ({ browser }) => {
  const context = await browser.newContext({ geolocation: pune, permissions: ['geolocation'] });
  const page = await context.newPage();
  const seen = areas(page);
  await page.goto('/map');
  await expect.poll(() => seen.some(holdsPune)).toBe(true);
  await context.close();
});

test('"Center on me" finds the walker, and says so when it can\'t', async ({ browser }) => {
  const context = await browser.newContext({ geolocation: pune, permissions: [], locale: 'en-IN' });
  const page = await context.newPage();
  const seen = areas(page);
  await page.goto('/map');
  const button = page.getByRole('button', { name: 'Center on me' });
  await button.click();
  await expect(page.getByText('Could not find your location.')).toBeVisible();
  expect(seen.some(holdsPune)).toBe(false);
  await context.grantPermissions(['geolocation']);
  await button.click();
  await expect.poll(() => seen.some(holdsPune)).toBe(true);
  await context.close();
});
