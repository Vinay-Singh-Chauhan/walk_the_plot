/**
 * Typed errors for audio recording and playback adapters.
 */

export class MicPermissionDeniedError extends Error {
  override readonly name = 'MicPermissionDeniedError';

  constructor(message = 'Microphone permission denied', cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
  }
}

export class RecorderUnsupportedError extends Error {
  override readonly name = 'RecorderUnsupportedError';

  constructor(message = 'Audio recording is not supported in this browser or webview', cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
  }
}

export class RecordingAbortedError extends Error {
  override readonly name = 'RecordingAbortedError';

  constructor(message = 'Audio recording was aborted', cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
  }
}

export class AudioPlaybackError extends Error {
  override readonly name = 'AudioPlaybackError';

  constructor(message = 'Audio playback failed', cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
  }
}
