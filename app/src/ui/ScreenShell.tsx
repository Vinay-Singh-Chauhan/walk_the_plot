import type { ReactElement, ReactNode } from 'react';

export type ScreenShellVariant = 'hero' | 'split';

export interface ScreenShellProps {
  variant?: ScreenShellVariant;
  stage?: ReactNode;
  topBar?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  glassDock?: boolean;
  className?: string;
}

export function ScreenShell({
  variant = 'hero',
  stage,
  topBar,
  children,
  footer,
  glassDock = true,
  className,
}: ScreenShellProps): ReactElement {
  const classes = ['wtp-shell', `wtp-shell--${variant}`, className ?? ''].filter(Boolean).join(' ');

  if (variant === 'split') {
    return (
      <div className={classes} data-variant="split">
        {stage ? <div className="wtp-shell-stage">{stage}</div> : null}
        <main className="wtp-shell-content">
          {topBar ? <div className="wtp-shell-topbar">{topBar}</div> : null}
          {children}
          {footer ? <div className="wtp-shell-footer">{footer}</div> : null}
        </main>
      </div>
    );
  }

  return (
    <div className={classes} data-variant="hero">
      {stage ? <div className="wtp-shell-stage">{stage}</div> : null}
      {topBar ? <div className="wtp-shell-topbar">{topBar}</div> : null}
      {children || footer ? (
        <main className="wtp-shell-dock">
          {glassDock ? (
            <div className="wtp-shell-glass">
              {children}
              {footer ? <div className="wtp-shell-footer">{footer}</div> : null}
            </div>
          ) : (
            <>
              {children}
              {footer ? <div className="wtp-shell-footer">{footer}</div> : null}
            </>
          )}
        </main>
      ) : null}
    </div>
  );
}
