import type { ReactElement } from 'react';
import { Icon, type IconName } from './Icon.tsx';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastProps {
  tone?: ToastTone;
  title?: string;
  message: string;
  dismissLabel?: string;
  onDismiss?: () => void;
  className?: string;
}

const toneIcons: Readonly<Record<ToastTone, IconName>> = {
  info: 'info',
  success: 'check',
  warning: 'alert',
  error: 'alert',
};

export function Toast({ tone = 'info', title, message, dismissLabel, onDismiss, className }: ToastProps): ReactElement {
  const isError = tone === 'error';
  const classes = ['wtp-toast', `wtp-toast--${tone}`, className ?? ''].filter(Boolean).join(' ');

  return (
    <div className={classes} role={isError ? 'alert' : 'status'} aria-live={isError ? 'assertive' : 'polite'}>
      <span className="wtp-toast-icon" aria-hidden="true">
        <Icon name={toneIcons[tone]} size={20} />
      </span>
      <div className="wtp-toast-copy">
        {title ? <p className="wtp-toast-title">{title}</p> : null}
        <p className="wtp-toast-message">{message}</p>
      </div>
      {onDismiss ? (
        <button type="button" className="wtp-toast-dismiss" onClick={onDismiss} aria-label={dismissLabel}>
          <Icon name="close" size={18} />
        </button>
      ) : null}
    </div>
  );
}
