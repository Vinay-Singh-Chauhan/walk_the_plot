export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled';

export interface ShareTarget {
  readonly canShare?: (data: ShareData) => boolean;
  readonly share?: (data: ShareData) => Promise<void>;
}

/**
 * Hands the poster to the phone's share sheet when it takes files; otherwise saves it as a download.
 * The poster never leaves the device unless the walker shares it.
 */
export async function sharePoster(
  blob: Blob,
  text: { readonly title: string; readonly body: string },
  target: ShareTarget = navigator,
  doc: Document = document,
): Promise<ShareOutcome> {
  const file = new File([blob], 'walk-the-plot-case-closed.png', { type: 'image/png' });
  const data: ShareData = { files: [file], title: text.title, text: text.body };
  if (target.share && target.canShare?.(data)) {
    try {
      await target.share(data);
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const link = doc.createElement('a');
    link.href = url;
    link.download = file.name;
    doc.body.append(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 10_000);
  }
  return 'downloaded';
}
