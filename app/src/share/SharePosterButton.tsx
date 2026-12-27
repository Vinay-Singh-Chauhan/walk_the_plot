import { notebookFor } from '../notebook/index.ts';
import { useState, type ReactElement } from 'react';
import { accusationStrings, type SuspectId } from '../accusation/index.ts';
import { Button, Icon } from '../ui/index.ts';
import { renderPoster, type PosterInput } from './poster.ts';
import { sharePoster, type ShareOutcome, type ShareTarget } from './sharePoster.ts';
import { shareStrings } from './strings.ts';
import './share.css';

export interface SharePosterButtonProps {
  readonly locale: string;
  /** The case's id, such as gayab-ghanti, and its title in the walker's language. */
  readonly caseId: string;
  readonly caseTitle: string;
  readonly steps: number;
  readonly cluesCount: number;
  readonly activeSeconds: number;
  readonly quote?: string | null;
  readonly suspect?: SuspectId | null;
  /** For tests. */
  readonly render?: (input: PosterInput) => Promise<Blob>;
  readonly target?: ShareTarget;
}

type State = 'idle' | 'working' | ShareOutcome | 'failed';

/** "Share my case poster": the walker's own quote and walk on a Case Closed card, made on the device. */
export function SharePosterButton({
  locale,
  caseId,
  caseTitle,
  steps,
  cluesCount,
  activeSeconds,
  quote = null,
  suspect = null,
  render = renderPoster,
  target,
}: SharePosterButtonProps): ReactElement {
  const words = shareStrings(locale);
  const [state, setState] = useState<State>('idle');

  const onShare = async () => {
    setState('working');
    try {
      const blob = await render({
        locale,
        words,
        caseTitle,
        twist: caseId === 'gayab-ghanti' ? words.twist : null,
        quote,
        suspectName: suspect ? accusationStrings(locale).suspects[suspect].name : null,
        steps,
        cluesCount,
        activeSeconds,
        objects: notebookFor(`${caseId}-${locale.split('-')[0] ?? 'en'}`)?.slice(0, cluesCount) ?? [],
      });
      setState(await sharePoster(blob, { title: words.shareTitle, body: words.shareText }, target));
    } catch {
      setState('failed');
    }
  };

  const note =
    state === 'shared' ? words.shared : state === 'downloaded' ? words.saved : state === 'failed' ? words.failed : null;

  return (
    <div className="wtp-share">
      <Button
        variant="secondary"
        fullWidth
        loading={state === 'working'}
        loadingLabel={words.working}
        icon={<Icon name="share" size={18} />}
        onClick={() => {
          void onShare();
        }}
      >
        {words.shareAction}
      </Button>
      <p className="wtp-share-note" role="status" aria-live="polite" data-state={state}>
        {note}
      </p>
    </div>
  );
}
