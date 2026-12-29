// Records the takes for the video (see README.md).
//   node story/video/build/capture.mjs live|stopgo   the desk demo on the live site: live Saaras and Prism
//   node story/video/build/capture.mjs case|cases|report|looks|languages   the app on sample data, from `pnpm preview`
import { chromium, recordTake } from './record.mjs';

const LIVE = process.env.LIVE_BASE ?? 'https://walktheplot.stubdevs.in';
const SAMPLE = process.env.SAMPLE_BASE ?? 'http://localhost:4173';
const seen = { 'wtp.opening': 'seen' };
const noMotion = (context) => context.addInitScript({ content: 'delete window.DeviceMotionEvent;' });
const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
const LANGUAGES = ['en', 'hi', 'ta', 'bn', 'te', 'mr', 'gu', 'kn', 'ml', 'pa', 'od'];

const takes = {
  /** Never use sample data here: the point is that this answer really goes through Sarvam. */
  live: (browser) =>
    recordTake(browser, 'live', { base: LIVE, setup: noMotion }, async ({ page, mark, begin }) => {
      await page.goto(`${LIVE}/?lang=en`);
      await button(page, 'Take the case').waitFor();
      await begin();
      await page.waitForTimeout(9000);
      mark('take-case');
      await button(page, 'Take the case').click();
      await button(page, 'Try at your desk').waitFor({ timeout: 20_000 });
      mark('welcome');
      await page.waitForTimeout(4000);
      mark('desk');
      await button(page, 'Try at your desk').click();
      await button(page, 'Start walking').waitFor();
      await page.waitForTimeout(1500);
      mark('start');
      await button(page, 'Start walking').click();
      await page.waitForTimeout(1200);
      mark('walk');
      await button(page, 'Walk').click();
      await page.getByRole('region', { name: 'One sentence, two results' }).waitFor({ timeout: 90_000 });
      mark('comparison');
      await page.getByRole('heading', { name: 'The Missing Bell' }).waitFor({ timeout: 120_000 });
      mark('solved');
      await page.waitForTimeout(6000);
      mark('to-review');
      await button(page, 'Review report drafts').click();
      await page.getByRole('heading', { name: 'Review your drafts' }).waitFor();
      mark('review');
      await page.waitForTimeout(4000);
    }),

  /** The full Case 1. The sample API starts a short silent pack, so its reply is changed to name the real one. */
  case: (browser) =>
    recordTake(browser, 'case', { base: SAMPLE, storage: seen, setup: async (context) => {
      await noMotion(context);
      await context.addInitScript(() => {
        const real = window.fetch;
        window.fetch = async (input, init) => {
          const res = await real(input, init);
          if (init?.method !== 'POST' || !/\/walks$/.test(input instanceof Request ? input.url : String(input))) return res;
          const walk = { ...(await res.json()), packId: 'gayab-ghanti-en', packVersion: 1, packUrl: '/packs/gayab-ghanti-en/v1/pack.json', language: 'en-IN' };
          return new Response(JSON.stringify(walk), { status: res.status, headers: { 'Content-Type': 'application/json' } });
        };
      });
    } }, async ({ page, mark, begin }) => {
      await page.goto(`${SAMPLE}/?lang=en`);
      await button(page, 'Start walking').click();
      for (const name of ['Allow motion', 'Allow microphone', 'Allow location']) await button(page, name).click();
      await button(page, 'Continue without access').click();
      await page.getByRole('checkbox').check();
      await button(page, 'Start the case').click();
      await button(page, 'Start walking').click();
      await button(page, 'Walk').click();
      const suspects = page.locator('[data-suspect]');
      for (const answer of ['POTHOLE', 'GARBAGE', 'STREETLIGHT']) {
        const choice = page.locator(`[data-clue-choice="${answer}"]`);
        await choice.waitFor({ timeout: 120_000 });
        if (answer === 'STREETLIGHT') {
          await begin();
          await page.waitForTimeout(1500);
        }
        mark(`answer-${answer}`);
        await choice.click();
        await choice.waitFor({ state: 'hidden' });
      }
      await suspects.first().waitFor({ timeout: 120_000 });
      mark('accusation');
      await page.waitForTimeout(6500);
      mark('accuse');
      await suspects.nth(1).click();
      await page.waitForTimeout(8000);
    }),

  /** The live desk demo, stopped in the middle of Tara's first line: the story really waits. */
  stopgo: (browser) =>
    recordTake(browser, 'stopgo', { base: LIVE, storage: seen, setup: noMotion }, async ({ page, mark, begin }) => {
      await page.goto(`${LIVE}/demo?lang=en`);
      await button(page, 'Start walking').click();
      await page.waitForTimeout(600);
      await begin();
      mark('walk');
      await button(page, 'Walk').click();
      await page.waitForTimeout(5200);
      mark('stop');
      await button(page, 'Stop').click();
      await page.waitForTimeout(6500);
      mark('walk-again');
      await button(page, 'Walk').click();
      await page.waitForTimeout(7000);
    }),

  /** The case list as cases are solved. */
  cases: (browser) =>
    recordTake(browser, 'cases', { base: SAMPLE, storage: seen, setup: noMotion }, async ({ page, mark, begin }) => {
      const order = ['gayab-ghanti', 'ulti-ghadi', 'sookha-fawwara', 'laal-chhatri'];
      await page.goto(`${SAMPLE}/?lang=en`);
      await button(page, 'Start walking').waitFor();
      await begin();
      for (let solved = 0; solved <= order.length; solved++) {
        await page.evaluate((ids) => localStorage.setItem('wtp.cases', JSON.stringify(ids)), order.slice(0, solved));
        await page.goto(`${SAMPLE}/?lang=en`);
        await page.getByRole('button', { name: /^Case \d of 5/ }).click();
        await page.locator('[data-case="aakhri-chiraag"]').waitFor();
        await page.waitForTimeout(1200);
        mark(`solved-${solved}`);
        await page.waitForTimeout(1000);
      }
    }),

  report: (browser) =>
    recordTake(browser, 'report', { base: SAMPLE, storage: seen, setup: noMotion }, async ({ page, mark, begin }) => {
      await page.goto(`${SAMPLE}/demo?lang=en`);
      await button(page, 'Start walking').waitFor();
      await button(page, 'End').click();
      await button(page, 'End and review').click();
      await page.getByRole('heading', { name: 'Pothole draft' }).waitFor();
      await page.waitForTimeout(800);
      await begin();
      await page.waitForTimeout(2500);
      mark('confirm');
      await button(page, 'Confirm report').first().click();
      await page.waitForTimeout(1800);
      mark('draft');
      await button(page, 'Draft complaint').click();
      await page.waitForTimeout(1500);
      mark('write');
      await button(page, 'Write complaint').click();
      await page.getByRole('textbox').waitFor();
      mark('complaint');
      await page.waitForTimeout(5000);
      await page.goto(`${SAMPLE}/map`);
      await page.getByRole('heading', { name: /^Issue: / }).first().waitFor();
      await page.waitForTimeout(2500);
      mark('map');
      await page.waitForTimeout(5000);
    }),

  looks: (browser) =>
    recordTake(browser, 'looks', { base: SAMPLE, storage: seen, setup: noMotion }, async ({ page, mark, begin }) => {
      // Each look is loaded fresh: the street is painted for the look it starts with.
      await page.goto(`${SAMPLE}/?lang=en`);
      await button(page, 'Start walking').waitFor();
      await begin();
      for (const look of ['morning', 'comic', 'predawn', 'dusk']) {
        await page.evaluate((value) => localStorage.setItem('wtp.theme', value), look);
        await page.goto(`${SAMPLE}/?lang=en`);
        await button(page, 'Start walking').waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1200);
        mark(`look-${look}`);
        await page.waitForTimeout(1300);
      }
    }),

  languages: (browser) =>
    recordTake(browser, 'languages', { base: SAMPLE, storage: seen, setup: noMotion }, async ({ page, mark, begin }) => {
      await page.goto(`${SAMPLE}/?lang=en`);
      await button(page, 'Start walking').waitFor();
      await page.waitForTimeout(500);
      await begin();
      for (const lang of LANGUAGES.slice(1)) {
        await page.goto(`${SAMPLE}/?lang=${lang}`);
        await page.locator(`html[lang^="${lang === 'od' ? 'or' : lang}-"]`).waitFor({ state: 'attached' });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1200);
        mark(`lang-${lang}`);
        await page.waitForTimeout(700);
      }
    }),
};

const names = process.argv.slice(2);
if (names.length === 0 || names.some((n) => !takes[n])) throw new Error(`choose from: ${Object.keys(takes).join(', ')}`);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const name of names) await takes[name](browser);
} finally {
  await browser.close();
}
