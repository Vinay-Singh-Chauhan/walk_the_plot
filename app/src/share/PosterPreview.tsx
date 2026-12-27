import { useEffect, useRef, type ReactElement } from 'react';
import { accusationStrings } from '../accusation/index.ts';
import { SharePosterButton } from './SharePosterButton.tsx';
import { drawPoster } from './poster.ts';
import { shareStrings } from './strings.ts';

/** Screen preview only: the poster drawn on the page, with the button below it. */
export function PosterPreview(): ReactElement {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const search = new URLSearchParams(window.location.search);
  const locale = search.get('lang') ?? 'en';
  const steps = Number(search.get('steps') ?? '1840');
  const quote =
    locale === 'hi'
      ? 'यहाँ बड़ा गड्ढा है और street light भी बंद है।'
      : 'There is a big pothole here, and the street light is off.';
  useEffect(() => {
    if (ref.current) {
      void drawPoster(ref.current, {
        locale,
        words: shareStrings(locale),
        caseTitle: locale === 'hi' ? 'Gayab Ghanti' : 'The Missing Bell',
        twist: shareStrings(locale).twist,
        quote,
        suspectName: accusationStrings(locale).suspects.RAMU.name,
        steps,
        cluesCount: 3,
        objects: ['wheel-mark', 'brass-flake', 'repair-receipt'],
        activeSeconds: 960,
      });
    }
  }, [locale, quote, steps]);
  return (
    <div style={{ display: 'grid', gap: 16, padding: 16, maxWidth: 420 }}>
      <canvas ref={ref} data-poster style={{ width: '100%', height: 'auto' }} />
      <SharePosterButton
        locale={locale}
        caseId="gayab-ghanti"
        caseTitle="The Missing Bell"
        steps={1840}
        cluesCount={3}
        activeSeconds={960}
        quote={quote}
        suspect="RAMU"
      />
    </div>
  );
}
