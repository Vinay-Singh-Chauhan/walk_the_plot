import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { DockHeightContext } from './shellViewport.ts';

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
  const dockRef = useRef<HTMLElement | null>(null);
  const [dockHeight, setDockHeight] = useState(0);
  const hasDock = variant === 'hero' && Boolean(children || footer);

  // The street raises its horizon when a tall dock would cover the road.
  useLayoutEffect(() => {
    const dock = dockRef.current;
    if (!hasDock || !dock) {
      setDockHeight(0);
      return;
    }
    const measure = () => setDockHeight(dock.offsetHeight);
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    return () => observer.disconnect();
  }, [hasDock]);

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
      {stage ? (
        <DockHeightContext.Provider value={dockHeight}>
          <div className="wtp-shell-stage">{stage}</div>
        </DockHeightContext.Provider>
      ) : null}
      {topBar ? <div className="wtp-shell-topbar">{topBar}</div> : null}
      {hasDock ? (
        <main ref={dockRef} className="wtp-shell-dock">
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
