import type { ReactElement } from 'react';
import { VoiceRibbon, type VoiceRibbonProps } from './VoiceRibbon.tsx';

export type LampMeterProps = VoiceRibbonProps;

/**
 * Pastel voice ribbon alias so callers referencing LampMeter
 * share the exact same flowing lavender-to-orange component.
 */
export function LampMeter(props: LampMeterProps): ReactElement {
  return <VoiceRibbon {...props} />;
}
