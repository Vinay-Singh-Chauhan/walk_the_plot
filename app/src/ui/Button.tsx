import { useState, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  icon?: ReactNode;
}

export function Button({
  variant = 'primary',
  fullWidth = false,
  loading = false,
  loadingLabel,
  disabled = false,
  icon,
  type = 'button',
  className,
  children,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  ...rest
}: ButtonProps): ReactElement {
  const [pressed, setPressed] = useState(false);
  const isDisabled = disabled || loading;

  const classes = ['wtp-btn', `wtp-btn--${variant}`, fullWidth ? 'wtp-btn--full' : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <button
      {...rest}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      data-pressed={pressed && !isDisabled ? 'true' : undefined}
      className={classes}
      onPointerDown={(e) => {
        if (!isDisabled) setPressed(true);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        setPressed(false);
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        setPressed(false);
        onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        setPressed(false);
        onPointerCancel?.(e);
      }}
      onKeyDown={(e) => {
        if (!isDisabled && (e.key === ' ' || e.key === 'Enter')) {
          setPressed(true);
        }
        onKeyDown?.(e);
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          setPressed(false);
        }
        onKeyUp?.(e);
      }}
    >
      {loading ? (
        <span className="wtp-btn-spinner" aria-hidden="true" />
      ) : icon ? (
        <span className="wtp-btn-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
    </button>
  );
}
