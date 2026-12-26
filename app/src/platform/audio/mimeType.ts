/**
 * Preferred recording MIME types in strict negotiation order.
 * All listed formats are accepted by Saaras speech-to-text.
 */
export const SUPPORTED_AUDIO_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
] as const;

export type MimeTypeSupportCheck = (mimeType: string) => boolean;

/**
 * Picks the first supported MediaRecorder MIME type, or '' when none is reported supported.
 */
export function pickSupportedMimeType(isTypeSupported?: MimeTypeSupportCheck | null): string {
  if (typeof isTypeSupported !== 'function') {
    return '';
  }

  for (const candidate of SUPPORTED_AUDIO_MIME_TYPES) {
    try {
      if (isTypeSupported(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore probe errors for individual containers and continue to next fallback.
    }
  }

  return '';
}
