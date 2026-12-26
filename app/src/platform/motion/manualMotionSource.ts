import type { MotionAccessResult, MotionSampleHandler, MotionSource } from './types.ts';

/**
 * Minimal in-memory MotionSource for desk mode and unit tests.
 */
export class ManualMotionSource implements MotionSource {
  private listener: MotionSampleHandler | null = null;

  async requestAccess(): Promise<MotionAccessResult> {
    return 'granted';
  }

  start(onSample: MotionSampleHandler): () => void {
    this.listener = onSample;
    return () => {
      if (this.listener === onSample) {
        this.listener = null;
      }
    };
  }

  emit(t: number, x: number, y: number, z: number): void {
    this.listener?.(t, x, y, z);
  }
}
