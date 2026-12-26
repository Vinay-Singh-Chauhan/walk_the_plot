import {
  derivePackBaseUrl,
  resolveContentPack,
  validateContentPack,
  type ResolvedContentPack,
  type ResolvedPackAudio,
} from '../../story/index.ts';
import type { ContentPack } from '../../api/contentPack.ts';

const TAP_REQUEST = /(^|\/)needs_tap[^/]*$/;
const TAP_CONFIRMATION = /(^|\/)tap_(pothole|garbage|streetlight|clear)[^/]*$/;

export async function fetchPack(url: string, signal: AbortSignal): Promise<ContentPack> {
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal });
  if (!response.ok) throw new Error(`Content pack: HTTP ${response.status}`);
  return validateContentPack(await response.json());
}

/**
 * The published packs file "pick a button" under `retry` and "pothole noted"
 * under `tapPrompt`, but the player speaks `retry` before listening again and
 * `tapPrompt` before the walker has chosen. Put each line where it is spoken.
 */
function arrangePromptLines(pack: ResolvedContentPack): ResolvedContentPack {
  const { lines } = pack;
  if (!lines) return pack;
  const isTapRequest = (clip: ResolvedPackAudio): boolean => TAP_REQUEST.test(clip.file);
  const retry = lines.retry ?? [];
  const tapPrompt = lines.tapPrompt ?? [];
  return {
    ...pack,
    lines: {
      ...lines,
      retry: retry.filter((clip) => !isTapRequest(clip)),
      tapPrompt: [...tapPrompt.filter((clip) => !TAP_CONFIRMATION.test(clip.file)), ...retry.filter(isTapRequest)],
    },
  };
}

export function toStoryPack(pack: ContentPack, packUrl: string): ResolvedContentPack {
  return arrangePromptLines(resolveContentPack(pack, derivePackBaseUrl(packUrl)));
}

/** Beat IDs from the first beat to the ending. */
export function storyOrder(pack: ResolvedContentPack): readonly string[] {
  const order: string[] = [];
  let id: string | undefined = pack.firstBeat;
  while (id !== undefined && !order.includes(id)) {
    order.push(id);
    const beat: ResolvedContentPack['beats'][number] | undefined = pack.beatsById[id];
    id = beat && beat.type !== 'ENDING' ? beat.next : undefined;
  }
  return order;
}
