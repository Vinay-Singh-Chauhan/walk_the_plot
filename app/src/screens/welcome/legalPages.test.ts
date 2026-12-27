import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEGAL_PAGES, renderLegalPage } from '../../../scripts/legal-pages.mjs';

describe('legal pages', () => {
  it.each(LEGAL_PAGES)('$page matches docs/legal/$source', ({ source, page }) => {
    const markdown = readFileSync(`../docs/legal/${source}`, 'utf8');
    expect(readFileSync(`public/${page}`, 'utf8')).toBe(renderLegalPage(markdown));
    expect(markdown).not.toMatch(/\[[A-Z ]+\]/);
  });
});
