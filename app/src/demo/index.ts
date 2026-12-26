export {
  DEFAULT_DEMO_CADENCE_SPM,
  DEFAULT_DEMO_SAMPLE_INTERVAL_MS,
  DEMO_GRAVITY_MS2,
  DEMO_STEP_AMPLITUDE_MS2,
  DemoMotionSource,
  MAX_DEMO_CADENCE_SPM,
  MIN_DEMO_CADENCE_SPM,
} from './demoMotionSource.ts';
export type { DemoMotionSourceOptions, IntervalScheduler } from './demoMotionSource.ts';

export {
  DEFAULT_DEMO_AUDIO_MIME_TYPE,
  DEFAULT_DEMO_LEVEL_INTERVAL_MS,
  DEFAULT_DEMO_RECORD_DURATION_MS,
  DEMO_RECORDER_MAX_MS,
  DemoRecorder,
  createSyntheticWavBlob,
} from './demoRecorder.ts';
export type { DemoRecorderOptions, DemoRecorderTimers } from './demoRecorder.ts';

export { SAMPLE_ANSWER_URL, SampleAnswerRecorder } from './sampleAnswer.ts';
export type { SampleAnswerOptions } from './sampleAnswer.ts';

export {
  DEFAULT_DEMO_PACK_SLUG,
  DEFAULT_DEMO_SCENARIOS,
  DEFAULT_DEMO_STREET,
  buildDemoAnswerResult,
  demoPackUrl,
  resolveSampleTranscript,
} from './demoConfig.ts';
export type {
  BuildDemoAnswerOptions,
  DemoScenario,
  DemoScenarioFinding,
  DemoScenarioId,
  DemoStreet,
  DemoTranscriptMap,
  DemoTranscriptsByLanguage,
} from './demoConfig.ts';

export { DEFAULT_QR_COLORS, buildPhoneWalkUrl, generateHandoffQrDataUrl } from './qrCode.ts';
export type { HandoffQrOptions, PhoneWalkUrlParams } from './qrCode.ts';

export { buildSideBySideComparison } from './sideBySide.ts';
export type { SideBySideClue, SideBySideComparison, SideBySideReportDraft } from './sideBySide.ts';
