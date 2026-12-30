/** Stride used when the walker hasn't given a height. */
export const DEFAULT_STRIDE_M = 0.7;

/** A common walking estimate: stride is about 41.5% of height. */
export const STRIDE_PER_HEIGHT = 0.415;

export const MIN_HEIGHT_CM = 100;
export const MAX_HEIGHT_CM = 230;

/** A height the profile accepts, or null. */
export function validHeightCm(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  return rounded >= MIN_HEIGHT_CM && rounded <= MAX_HEIGHT_CM ? rounded : null;
}

/** Stride length in metres for a height, or the default with no usable height. */
export function strideM(heightCm?: number | null): number {
  const height = validHeightCm(heightCm);
  return height === null ? DEFAULT_STRIDE_M : Math.round(height * STRIDE_PER_HEIGHT) / 100;
}

/** Distance in metres; we never measure position, only steps. */
export function distanceM(steps: number, stride: number = DEFAULT_STRIDE_M): number {
  if (!Number.isFinite(steps) || steps <= 0 || !Number.isFinite(stride) || stride <= 0) return 0;
  return Math.round(steps * stride);
}
