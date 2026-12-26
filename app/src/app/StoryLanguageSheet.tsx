import type { ReactElement } from 'react';
import type { LocaleMeta, Translator } from '../i18n/index.ts';
import { Button, Sheet } from '../ui/index.ts';

export interface StoryLanguageSheetProps {
  readonly t: Translator;
  readonly locale: LocaleMeta<string>;
  readonly onAccept: () => void;
  readonly onClose: () => void;
}

/** The interface language stays; only the story and its captions play in `locale`. */
export function StoryLanguageSheet({ t, locale, onAccept, onClose }: StoryLanguageSheetProps): ReactElement {
  return (
    <Sheet
      open
      onClose={onClose}
      title={t('common.switchLanguage')}
      closeLabel={t('common.close')}
      actions={
        <>
          <Button variant="primary" fullWidth onClick={onAccept}>
            {`${t('common.continue')} · ${locale.nativeName}`}
          </Button>
          <Button variant="secondary" fullWidth onClick={onClose}>
            {t('common.cancel')}
          </Button>
        </>
      }
    >
      <p>
        {t('walk.title')} · {t('common.languageLabel')}: <strong lang={locale.bcp47}>{locale.nativeName}</strong>
      </p>
    </Sheet>
  );
}
