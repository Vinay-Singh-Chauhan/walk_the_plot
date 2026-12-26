import type { MotionSample, SensorPlacement, SensorRecording } from './types.ts';

const VALID_PLACEMENTS: readonly SensorPlacement[] = ['hand', 'pocket', 'bag', 'desk', 'unknown'];

export interface SensorRecorderStartOptions {
  readonly placement?: SensorPlacement;
  readonly recordedAt?: string;
  readonly notes?: string;
}

/**
 * Pure TypeScript recorder for capturing accelerometer traces from the /debug
 * page and exporting JSON files compatible with quality/sensors/ replay tests.
 */
export class SensorRecorder {
  private recording = false;
  private placement: SensorPlacement = 'unknown';
  private recordedAt = '';
  private notes: string | undefined;
  private samples: MotionSample[] = [];

  start(options?: SensorRecorderStartOptions): void {
    this.samples = [];
    this.placement = options?.placement ?? 'unknown';
    this.recordedAt = options?.recordedAt ?? new Date().toISOString();
    this.notes = options?.notes;
    this.recording = true;
  }

  record(t: number, x: number, y: number, z: number): boolean {
    if (
      !this.recording ||
      !Number.isFinite(t) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z)
    ) {
      return false;
    }

    this.samples.push({ t, x, y, z });
    return true;
  }

  stop(): void {
    this.recording = false;
  }

  isRecording(): boolean {
    return this.recording;
  }

  getSampleCount(): number {
    return this.samples.length;
  }

  clear(): void {
    this.recording = false;
    this.samples = [];
    this.notes = undefined;
  }

  export(): SensorRecording {
    const base: SensorRecording = {
      version: 1,
      recordedAt: this.recordedAt || new Date().toISOString(),
      placement: this.placement,
      sampleRateHz: computeSampleRateHz(this.samples),
      samples: this.samples.slice(),
    };

    if (this.notes !== undefined) {
      return { ...base, notes: this.notes };
    }
    return base;
  }

  toJSON(pretty = false): string {
    return JSON.stringify(this.export(), null, pretty ? 2 : undefined);
  }
}

function computeSampleRateHz(samples: readonly MotionSample[]): number {
  if (samples.length < 2) {
    return 0;
  }
  const durationMs = samples[samples.length - 1].t - samples[0].t;
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return 0;
  }
  const hz = ((samples.length - 1) * 1000) / durationMs;
  return Math.round(hz * 100) / 100;
}

export function parseSensorRecording(json: string): SensorRecording {
  const parsed: unknown = JSON.parse(json);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Sensor recording must be a JSON object.');
  }

  const record = parsed as Record<string, unknown>;
  if (record.version !== 1) {
    throw new Error('Sensor recording version must be 1.');
  }
  if (typeof record.recordedAt !== 'string' || record.recordedAt.length === 0) {
    throw new Error('Sensor recording recordedAt must be a non-empty string.');
  }
  if (
    typeof record.placement !== 'string' ||
    !VALID_PLACEMENTS.includes(record.placement as SensorPlacement)
  ) {
    throw new Error(`Invalid sensor placement: ${String(record.placement)}.`);
  }
  if (typeof record.sampleRateHz !== 'number' || !Number.isFinite(record.sampleRateHz) || record.sampleRateHz < 0) {
    throw new Error('Sensor recording sampleRateHz must be a non-negative finite number.');
  }
  if (!Array.isArray(record.samples)) {
    throw new Error('Sensor recording samples must be an array.');
  }

  const samples: MotionSample[] = record.samples.map((raw, index) => {
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Sample at index ${index} must be an object.`);
    }
    const s = raw as Record<string, unknown>;
    if (
      typeof s.t !== 'number' ||
      typeof s.x !== 'number' ||
      typeof s.y !== 'number' ||
      typeof s.z !== 'number' ||
      !Number.isFinite(s.t) ||
      !Number.isFinite(s.x) ||
      !Number.isFinite(s.y) ||
      !Number.isFinite(s.z)
    ) {
      throw new Error(`Sample at index ${index} must contain finite numeric t, x, y, z fields.`);
    }
    return { t: s.t, x: s.x, y: s.y, z: s.z };
  });

  const result: SensorRecording = {
    version: 1,
    recordedAt: record.recordedAt,
    placement: record.placement as SensorPlacement,
    sampleRateHz: record.sampleRateHz,
    samples,
  };

  if (typeof record.synthetic === 'boolean') {
    return {
      ...result,
      synthetic: record.synthetic,
      ...(typeof record.notes === 'string' ? { notes: record.notes } : {}),
    };
  }
  if (typeof record.notes === 'string') {
    return { ...result, notes: record.notes };
  }
  return result;
}
