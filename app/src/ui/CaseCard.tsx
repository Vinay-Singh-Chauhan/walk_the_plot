import type { ReactElement, ReactNode } from 'react';
import type { ClueIconKey } from './art/index.ts';
import { ClueIcon } from './Icon.tsx';

export type StatusTone = 'lavender' | 'sage' | 'orange' | 'coral' | 'muted';

export interface CaseCardProps {
  tabBadge?: string;
  clueType?: ClueIconKey;
  statusLabel?: string;
  statusTone?: StatusTone;
  title: string;
  subtitle?: string;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function CaseCard({
  tabBadge,
  clueType,
  statusLabel,
  statusTone = 'lavender',
  title,
  subtitle,
  children,
  actions,
  className,
}: CaseCardProps): ReactElement {
  const classes = ['wtp-case-card', tabBadge ? 'wtp-case-card-has-tab' : '', className ?? ''].filter(Boolean).join(' ');

  return (
    <article className={classes}>
      {tabBadge ? <span className="wtp-case-card-tab">{tabBadge}</span> : null}
      <div className="wtp-case-card-head">
        {clueType ? <ClueIcon type={clueType} size={48} /> : null}
        <div className="wtp-case-card-copy">
          <h3 className="wtp-case-card-title">{title}</h3>
          {subtitle ? <p className="wtp-case-card-subtitle">{subtitle}</p> : null}
        </div>
        {statusLabel ? <span className={`wtp-pill wtp-pill--${statusTone}`}>{statusLabel}</span> : null}
      </div>
      {children ? <div className="wtp-case-card-body">{children}</div> : null}
      {actions ? <div className="wtp-case-card-actions">{actions}</div> : null}
    </article>
  );
}
