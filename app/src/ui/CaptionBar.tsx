import type { ReactElement } from 'react';
import type { TaraMood } from './art/index.ts';
import { TaraAvatar } from './Icon.tsx';

export interface CaptionBarProps {
  speaker: string;
  text: string;
  /** The text as spoken lines. With two or more, only the active one and its neighbours show. */
  lines?: readonly string[];
  activeLine?: number;
  subtext?: string;
  mood?: TaraMood;
  loading?: boolean;
  debugLabel?: string;
  className?: string;
}

export function CaptionBar({
  speaker,
  text,
  lines = [],
  activeLine = 0,
  subtext,
  mood = 'curious',
  loading = false,
  debugLabel,
  className,
}: CaptionBarProps): ReactElement {
  const showDebug = Boolean(debugLabel && debugLabel.trim().length > 0);
  const classes = ['wtp-caption', className ?? ''].filter(Boolean).join(' ');

  return (
    <div className={classes} aria-live="polite" aria-busy={loading || undefined}>
      <div className="wtp-caption-avatar">
        <TaraAvatar mood={mood} size={62} />
      </div>
      <div className="wtp-caption-body">
        <p className="wtp-caption-speaker">{speaker}</p>
        {loading ? (
          <div className="wtp-caption-skeleton" aria-hidden="true">
            <span className="wtp-skeleton-line" />
            <span className="wtp-skeleton-line wtp-skeleton-line--short" />
          </div>
        ) : lines.length > 1 ? (
          <CaptionLines lines={lines} active={Math.min(Math.max(0, activeLine), lines.length - 1)} />
        ) : (
          <p className="wtp-caption-text">{text}</p>
        )}
        {subtext ? <p className="wtp-caption-subtext">{subtext}</p> : null}
        {showDebug ? <span className="wtp-caption-debug">{debugLabel}</span> : null}
      </div>
    </div>
  );
}

/** Follows the voice like song lyrics: the spoken line in full, the ones around it softer and cut to one row. */
function CaptionLines({ lines, active }: { lines: readonly string[]; active: number }): ReactElement {
  return (
    <div className="wtp-caption-lines">
      <p className="wtp-caption-near" aria-hidden="true">
        {lines[active - 1] ?? ''}
      </p>
      <p key={`${active}-${lines[active]}`} className="wtp-caption-text wtp-caption-now">
        {lines[active]}
      </p>
      <p className="wtp-caption-near" aria-hidden="true">
        {lines[active + 1] ?? ''}
      </p>
    </div>
  );
}
