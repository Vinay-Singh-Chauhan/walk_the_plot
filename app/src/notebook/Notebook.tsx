import type { ReactElement } from 'react';
import { NotebookGlyph } from './glyphs.tsx';
import { notebookFor } from './objects.ts';
import { notebookStrings } from './strings.ts';
import './notebook.css';

export interface NotebookProps {
  /** The walk's pack, such as gayab-ghanti-ta; its case decides the three objects. */
  readonly packId: string;
  /** How many objects Tara has so far: the walk's accepted answers (view.cluesCount). */
  readonly found: number;
  readonly locale: string;
  /** The newest object drops onto the page, unless motion is reduced. */
  readonly dropNewest?: boolean;
  readonly reducedMotion?: boolean;
  /** Leave out the visible heading where the surrounding card already names the notebook. */
  readonly hideTitle?: boolean;
  readonly className?: string;
}

/**
 * DR8: Tara's notebook. One page, three slots: what the walker has found so far, and dashed outlines for
 * what is still hidden. Renders nothing for a case without objects.
 */
export function Notebook({
  packId,
  found,
  locale,
  dropNewest = false,
  reducedMotion = false,
  hideTitle = false,
  className,
}: NotebookProps): ReactElement | null {
  const objects = notebookFor(packId);
  if (!objects) return null;
  const words = notebookStrings(locale);
  const count = Math.max(0, Math.min(objects.length, Math.floor(found)));

  return (
    <section
      className={['wtp-nb', className ?? ''].filter(Boolean).join(' ')}
      aria-label={words.title}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
    >
      {hideTitle ? null : <p className="wtp-nb-title">{words.title}</p>}
      <ol className="wtp-nb-page">
        {objects.map((id, index) => {
          const has = index < count;
          const isNew = has && dropNewest && index === count - 1;
          return (
            <li
              key={id}
              className={[
                'wtp-nb-slot',
                has ? 'wtp-nb-slot--found' : 'wtp-nb-slot--hidden',
                isNew ? 'wtp-nb-slot--new' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              data-object={has ? id : undefined}
            >
              <span className="wtp-nb-art">
                {has ? (
                  <NotebookGlyph id={id} size={50} />
                ) : (
                  <span className="wtp-nb-unknown" aria-hidden="true">
                    ?
                  </span>
                )}
              </span>
              <span className="wtp-nb-label">{has ? words.objects[id] : words.stillHidden}</span>
              {isNew ? <span className="wtp-nb-new">{words.newLabel}</span> : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
