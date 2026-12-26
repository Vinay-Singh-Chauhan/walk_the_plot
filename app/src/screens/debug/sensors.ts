import { WebMotionSource, type MotionSource } from '../../platform/motion/index.ts';

/** A live microphone that only exposes its current waveform; it never records. */
export interface MicTap {
  read(): ArrayLike<number>;
  stop(): void;
}

export interface DebugSensors {
  /** False when this browser has no motion sensor API at all (most laptops). */
  readonly motionAvailable: () => boolean;
  readonly motion: () => MotionSource;
  readonly openMic: () => Promise<MicTap>;
  readonly geolocation: Geolocation | undefined;
}

export class MicUnsupportedError extends Error {}

async function openBrowserMic(): Promise<MicTap> {
  const AudioContextCtor =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || !AudioContextCtor) {
    throw new MicUnsupportedError();
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const context = new AudioContextCtor();
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  context.createMediaStreamSource(stream).connect(analyser);
  const buffer = new Float32Array(analyser.fftSize);
  return {
    read() {
      analyser.getFloatTimeDomainData(buffer);
      return buffer;
    },
    stop() {
      stream.getTracks().forEach((track) => track.stop());
      void context.close();
    },
  };
}

export const BROWSER_SENSORS: DebugSensors = {
  motionAvailable: () => typeof window !== 'undefined' && typeof DeviceMotionEvent !== 'undefined',
  motion: () => new WebMotionSource(),
  openMic: openBrowserMic,
  geolocation: typeof navigator === 'undefined' ? undefined : navigator.geolocation,
};

export function isPermissionError(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError');
}
