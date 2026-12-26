export type MotionAccessResult = 'granted' | 'denied';

export type MotionSampleHandler = (t: number, x: number, y: number, z: number) => void;

/**
 * Port for reading 3-axis accelerometer samples (including gravity, m/s^2).
 * Matches docs/prd/technical-solution.md verbatim.
 */
export interface MotionSource {
  requestAccess(): Promise<'granted' | 'denied'>;
  start(onSample: (t: number, x: number, y: number, z: number) => void): () => void;
}

export interface MotionSample {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type SensorPlacement = 'hand' | 'pocket' | 'bag' | 'desk' | 'unknown';

export interface SensorRecording {
  readonly version: 1;
  readonly recordedAt: string;
  readonly placement: SensorPlacement;
  readonly sampleRateHz: number;
  readonly synthetic?: boolean;
  readonly notes?: string;
  readonly samples: readonly MotionSample[];
}
