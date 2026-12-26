export {
  AudioPlaybackError,
  MicPermissionDeniedError,
  RecorderUnsupportedError,
  RecordingAbortedError,
} from './errors.ts';
export { SUPPORTED_AUDIO_MIME_TYPES, pickSupportedMimeType } from './mimeType.ts';
export type { MimeTypeSupportCheck } from './mimeType.ts';
export {
  DEFAULT_INITIAL_GRACE_MS,
  DEFAULT_SILENCE_MS,
  DEFAULT_SILENCE_THRESHOLD,
  MAX_RECORD_MS,
  WebRecorder,
  computeRmsLevel,
} from './webRecorder.ts';
export type { WebRecorderOptions } from './webRecorder.ts';
export { WebAudioPlayer } from './webAudioPlayer.ts';
export type { WebAudioPlayerOptions } from './webAudioPlayer.ts';
export { WebChimePlayer, recordAfterChime } from './webChimePlayer.ts';
export type { RecordAfterChimeParams, WebChimePlayerOptions } from './webChimePlayer.ts';
export { FakeAudioPlayer, FakeChimePlayer, FakeRecorder } from './fakes.ts';
export type { FakeAudioPlayCall, FakeRecorderCall } from './fakes.ts';
export type {
  AnalyserNodeLike,
  AudioContextLike,
  AudioElementLike,
  AudioNodeLike,
  AudioParamLike,
  AudioPlayOptions,
  AudioPlayer,
  ChimePlayOptions,
  ChimePlayer,
  FrameScheduler,
  GainNodeLike,
  MediaRecorderDataEventLike,
  MediaRecorderErrorEventLike,
  MediaRecorderLike,
  MediaStreamLike,
  MediaTrackLike,
  OscillatorNodeLike,
  RecordOptions,
  Recorder,
  RecorderAccessResult,
  TimerScheduler,
} from './types.ts';
