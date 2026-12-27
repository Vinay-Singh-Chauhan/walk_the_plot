import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitQuote, fitSize, formatCount, wrapLines } from './layout.ts';
import { walkStats, type PosterInput } from './poster.ts';
import { SharePosterButton } from './SharePosterButton.tsx';
import { sharePoster } from './sharePoster.ts';
import { SHARE_LOCALES, shareStrings } from './strings.ts';

const measure = (line: string) => line.length * 10;
const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('walk numbers on the poster', () => {
  const words = shareStrings('en');

  it('shows steps, clues and minutes when the walk has them', () => {
    expect(walkStats({ steps: 1840, cluesCount: 3, activeSeconds: 960, locale: 'en', words })).toEqual([
      { kind: 'steps', value: '1,840', label: 'steps' },
      { kind: 'clues', value: '3', label: 'clues' },
      { kind: 'minutes', value: '16', label: 'min' },
    ]);
  });

  it('leaves out a number that would read 0, such as steps with no motion sensor', () => {
    const stats = walkStats({ steps: 0, cluesCount: 1, activeSeconds: 20, locale: 'en', words });
    expect(stats.map((stat) => stat.kind)).toEqual(['clues']);
  });
});

describe('poster fitting', () => {
  // 10 px a character at size 40, scaling with size.
  const at = (text: string, size: number) => text.length * (size / 4);

  it('picks the largest title size that fits, else the smallest', () => {
    expect(fitSize([86, 66, 50], 400, (size) => at('The Missing Bell', size))).toBe(86);
    expect(fitSize([86, 66, 50], 300, (size) => at('The Missing Bell', size))).toBe(66);
    expect(fitSize([86, 66, 50], 10, (size) => at('The Missing Bell', size))).toBe(50);
  });

  it('shrinks a long quote before it ever cuts it', () => {
    const quote = 'one two three four five six seven eight nine ten eleven twelve';
    const roomy = fitQuote(quote, 400, 400, [60, 40], at);
    expect(roomy.size).toBe(60);
    const tight = fitQuote(quote, 400, 160, [60, 40], at);
    expect(tight.size).toBe(40);
    expect(tight.lines.join(' ')).toBe(quote);
    expect(tight.lines.length * tight.lineHeight).toBeLessThanOrEqual(160);
  });

  it('cuts with an ellipsis only when even the smallest size cannot fit', () => {
    const quote = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen';
    const cut = fitQuote(quote, 200, 60, [60, 40], at);
    expect(cut.lines).toHaveLength(1);
    expect(cut.lines[0]).toMatch(/…$/);
  });
});

describe('wrapLines', () => {
  it('wraps words to the width and cuts with an ellipsis after the last line', () => {
    expect(wrapLines('yahan bada gaddha hai', 110, measure, 3)).toEqual(['yahan bada', 'gaddha hai']);
    const cut = wrapLines('one two three four five six seven eight', 100, measure, 2);
    expect(cut).toHaveLength(2);
    expect(cut[1]?.endsWith('…')).toBe(true);
    expect(measure(cut[1] ?? '')).toBeLessThanOrEqual(100);
  });

  it('keeps a single long word whole rather than dropping it', () => {
    expect(wrapLines('supercalifragilistic', 50, measure, 2)).toEqual(['supercalifragilistic']);
  });

  it('formats counts for the walker', () => {
    expect(formatCount(1234.4, 'en-IN')).toBe('1,234');
    expect(formatCount(-3, 'en')).toBe('0');
  });
});

describe('sharePoster', () => {
  it('uses the share sheet when it takes files', async () => {
    const share = vi.fn(async () => undefined);
    const outcome = await sharePoster(png, { title: 't', body: 'b' }, { canShare: () => true, share });
    expect(outcome).toBe('shared');
    const data = (share.mock.calls[0] as unknown as [ShareData])[0];
    expect(data.files?.[0]?.name).toBe('walk-the-plot-case-closed.png');
  });

  it('treats a closed share sheet as a choice, and downloads where sharing files is not possible', async () => {
    const abort = vi.fn(async () => {
      throw new DOMException('closed', 'AbortError');
    });
    expect(await sharePoster(png, { title: 't', body: 'b' }, { canShare: () => true, share: abort })).toBe('cancelled');

    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:poster');
    expect(await sharePoster(png, { title: 't', body: 'b' }, {})).toBe('downloaded');
    expect(click).toHaveBeenCalledTimes(1);
  });
});

describe('SharePosterButton', () => {
  it('puts the walker’s words, suspect and walk on the poster, then shares it', async () => {
    const renderPoster = vi.fn<(input: PosterInput) => Promise<Blob>>(async () => png);
    const share = vi.fn(async () => undefined);
    render(
      <SharePosterButton
        locale="hi"
        caseId="gayab-ghanti"
        caseTitle="Gayab Ghanti"
        steps={1840}
        cluesCount={3}
        activeSeconds={900}
        quote="यहाँ बड़ा गड्ढा है"
        suspect="RAMU"
        render={renderPoster}
        target={{ canShare: () => true, share }}
      />,
    );
    const words = shareStrings('hi');
    fireEvent.click(screen.getByRole('button', { name: words.shareAction }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(words.shared));
    expect(renderPoster).toHaveBeenCalledWith(
      expect.objectContaining({
        caseTitle: 'Gayab Ghanti',
        twist: words.twist,
        quote: 'यहाँ बड़ा गड्ढा है',
        suspectName: 'Ramu Kaka',
        steps: 1840,
        cluesCount: 3,
        objects: ['wheel-mark', 'brass-flake', 'repair-receipt'],
      }),
    );
  });

  it('says so when the poster cannot be made', async () => {
    render(
      <SharePosterButton
        locale="en"
        caseId="ulti-ghadi"
        caseTitle="The Backward Clock"
        steps={0}
        cluesCount={0}
        activeSeconds={0}
        render={() => Promise.reject(new Error('no canvas'))}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: shareStrings('en').shareAction }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(shareStrings('en').failed));
  });
});

describe('poster text', () => {
  it.each(SHARE_LOCALES)('%s keeps the {name} slot and the site link', (code) => {
    const words = shareStrings(code);
    expect(words.suspected('XYZ')).toContain('XYZ');
    expect(words.shareText).toMatch(/https:\/\/walktheplot\.stubdevs\.in$/);
  });

  it('covers all 11 languages', () => {
    expect(SHARE_LOCALES).toHaveLength(11);
  });
});
