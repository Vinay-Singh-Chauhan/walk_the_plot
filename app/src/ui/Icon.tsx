import type { ReactElement } from 'react';
import type { ClueIconKey, TaraMood } from './art/index.ts';
import { artUris, clueIconUris, getArtDataUri, taraMoodArt } from './artUris.ts';
import { useTheme } from './theme/index.ts';

export type IconName =
  | 'pause'
  | 'play'
  | 'mic'
  | 'mic-off'
  | 'close'
  | 'check'
  | 'map'
  | 'share'
  | 'wifi-off'
  | 'alert'
  | 'info'
  | 'copy'
  | 'compass'
  | 'locate'
  | 'chevron-right'
  | 'footsteps'
  | 'lamp'
  | 'volume'
  | 'globe'
  | 'qr'
  | 'arrow-left'
  | 'palette'
  | 'lock';

export interface IconProps {
  name: IconName;
  size?: number;
  label?: string;
  className?: string;
}

const iconPaths: Readonly<Record<IconName, ReactElement>> = {
  pause: (
    <>
      <rect x="6" y="4" width="4.5" height="16" rx="1.5" fill="currentColor" stroke="none" />
      <rect x="13.5" y="4" width="4.5" height="16" rx="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  play: (
    <path
      d="M7 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 7 5.2Z"
      fill="currentColor"
      stroke="none"
    />
  ),
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7" />
    </>
  ),
  'mic-off': (
    <>
      <path d="M9 9v2.5a3 3 0 0 0 5.12 2.12M15 9.3V6a3 3 0 0 0-5.94-.6" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 10.6 5.05M18.5 11.5a6.48 6.48 0 0 1-.82 3.16M12 18v3M8.5 21h7" />
      <path d="M4 4l16 16" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 12.5 9.5 17 19 7.5" />,
  map: (
    <>
      <path d="M3.5 6.2 9 4l6 2.2 5.5-2.2v13.8L15 20l-6-2.2-5.5 2.2V6.2Z" />
      <path d="M9 4v13.8M15 6.2V20" />
    </>
  ),
  share: (
    <>
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
    </>
  ),
  'wifi-off': (
    <>
      <path d="M2.5 8.5A15.4 15.4 0 0 1 7.2 5.7M11.6 4.8A15.4 15.4 0 0 1 21.5 8.5" />
      <path d="M6 12a10.4 10.4 0 0 1 2.8-1.7M13.5 10.1a10.4 10.4 0 0 1 4.5 1.9" />
      <path d="M9.5 15.5a5 5 0 0 1 5 0" />
      <circle cx="12" cy="19" r="1.2" fill="currentColor" stroke="none" />
      <path d="M3.5 3.5l17 17" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3.8 21 19.5a1 1 0 0 1-.87 1.5H3.87A1 1 0 0 1 3 19.5L12 3.8Z" />
      <path d="M12 9.5v4.5" />
      <circle cx="12" cy="17.2" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.2" />
      <circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.2" />
      <path d="M6 15H5.5A2.5 2.5 0 0 1 3 12.5V5.5A2.5 2.5 0 0 1 5.5 3h7A2.5 2.5 0 0 1 15 5.5V6" />
    </>
  ),
  locate: (
    <>
      <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <path
        d="M12 2v4M12 18v4M2 12h4M18 12h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z" />
    </>
  ),
  'chevron-right': <path d="m9 5.5 6.5 6.5L9 18.5" />,
  footsteps: (
    <>
      <ellipse cx="8.5" cy="9.5" rx="2.6" ry="4" />
      <circle cx="8.5" cy="15.8" r="1.4" fill="currentColor" stroke="none" />
      <ellipse cx="15.5" cy="7.5" rx="2.6" ry="4" />
      <circle cx="15.5" cy="13.8" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  lamp: (
    <>
      <path d="M12 3v3M8.5 8.5h7l-1 6h-5l-1-6ZM12 14.5V21M9 21h6" />
      <path d="M7.5 8.5 12 4.5l4.5 4" />
    </>
  ),
  volume: (
    <>
      <path d="M4.5 9.5H8l4.5-3.8v12.6L8 14.5H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" />
      <path d="M15.8 9.2a4.5 4.5 0 0 1 0 5.6M18.4 6.8a8 8 0 0 1 0 10.4" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 12h17M12 3c2.8 2.6 4.2 5.7 4.2 9s-1.4 6.4-4.2 9c-2.8-2.6-4.2-5.7-4.2-9s1.4-6.4 4.2-9Z" />
    </>
  ),
  qr: (
    <>
      <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.2" />
      <rect x="14" y="3.5" width="6.5" height="6.5" rx="1.2" />
      <rect x="3.5" y="14" width="6.5" height="6.5" rx="1.2" />
      <path
        d="M14 14h2.5v2.5H14zM18 14h2.5v2.5H18zM14 18h2.5v2.5H14zM18 18h2.5v2.5H18z"
        fill="currentColor"
        stroke="none"
      />
    </>
  ),
  'arrow-left': <path d="M19 12H5.5M11.5 5.5 5 12l6.5 6.5" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.6-2.1-.5-1.5.3-2.9 2-2.900h2.100a2.8 2.8 0 0 0 2.8-2.800C20.5 7.3 16.7 3.5 12 3.500Z" />
      <circle cx="8" cy="11.5" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="11" cy="7.8" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="8.6" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
};

export function Icon({ name, size = 22, label, className }: IconProps): ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `wtp-icon ${className}` : 'wtp-icon'}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {iconPaths[name]}
    </svg>
  );
}

export interface ClueIconProps {
  type: ClueIconKey;
  size?: number;
  alt?: string;
  className?: string;
}

export function ClueIcon({ type, size = 40, alt = '', className }: ClueIconProps): ReactElement {
  return (
    <img
      src={clueIconUris[type]}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      className={className ? `wtp-clue-icon ${className}` : 'wtp-clue-icon'}
      draggable={false}
    />
  );
}

export interface TaraAvatarProps {
  mood?: TaraMood;
  size?: number;
  alt?: string;
  className?: string;
}

export function TaraAvatar({ mood = 'curious', size = 68, alt = '', className }: TaraAvatarProps): ReactElement {
  const theme = useTheme();
  const height = Math.round(size * 1.25);
  return (
    <img
      src={getArtDataUri(taraMoodArt[mood], theme)}
      width={size}
      height={height}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      className={className ? `wtp-tara-avatar ${className}` : 'wtp-tara-avatar'}
      draggable={false}
    />
  );
}

export interface BrandBellProps {
  size?: number;
  alt?: string;
  className?: string;
}

export function BrandBell({ size = 28, alt = '', className }: BrandBellProps): ReactElement {
  return (
    <img
      src={artUris.brassBell}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      className={className ? `wtp-brand-bell ${className}` : 'wtp-brand-bell'}
      draggable={false}
    />
  );
}
