import { expect, type Page } from '@playwright/test';

/** No motion sensor at all, like a laptop, so the app must offer the Walk/Stop switch. */
export async function withoutMotionSensor(page: Page): Promise<void> {
  await page.addInitScript({ content: 'delete window.DeviceMotionEvent;' });
}

/** Makes the next `times` calls whose method and URL match fail before the mock API sees them. */
export async function failApi(
  page: Page,
  match: { readonly method: string; readonly url: RegExp; readonly status: number; readonly code: string },
  times = 1,
): Promise<void> {
  const { method, url, status, code } = match;
  const body = { type: 'https://walktheplot.app/errors/test', title: 'test', status, code, requestId: 'req_e2e' };
  await page.addInitScript({
    content: `{
      const real = window.fetch;
      let left = ${times};
      window.fetch = (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        if (left > 0 && (init?.method ?? 'GET') === '${method}' && ${url}.test(url)) {
          left -= 1;
          return Promise.resolve(new Response('${JSON.stringify(body)}', {
            status: ${status}, headers: { 'Content-Type': 'application/problem+json' },
          }));
        }
        return real(input, init);
      };
    }`,
  });
}

/** Opens the desk demo and ends it at once, which leads to review with the mock's two drafts. */
export async function openReview(page: Page): Promise<void> {
  await page.goto('/demo');
  await expect(page.getByRole('button', { name: 'Start walking' })).toBeVisible();
  await page.getByRole('button', { name: 'End', exact: true }).click();
  await page.getByRole('button', { name: 'End and review' }).click();
  await expect(page.getByRole('heading', { name: 'Review your drafts' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pothole draft' })).toBeVisible();
}

export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate<number>(
    'document.documentElement.scrollWidth - document.documentElement.clientWidth',
  );
  expect(overflow).toBeLessThanOrEqual(0);
}
