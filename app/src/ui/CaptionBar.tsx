import type { ReactElement } from 'react';
import type { TaraMood } from './art/index.ts';
import { TaraAvatar } from './Icon.tsx';

export interface CaptionBarProps {
  speaker: string;
  text: string;
  subtext?: string;
  mood?: TaraMood;
  loading?: boolean;
  debugLabel?: string;
  className?: string;
}

export function CaptionBar({
  speaker,
  text,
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
        ) : (
          <p className="wtp-caption-text">{text}</p>
        )}
        {subtext ? <p className="wtp-caption-subtext">{subtext}</p> : null}
        {showDebug ? <span className="wtp-caption-debug">{debugLabel}</span> : null}
      </div>
    </div>
  );
}
