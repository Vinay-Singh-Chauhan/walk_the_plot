import { useState, type ReactElement } from 'react';
import { LOCALE_METADATA, htmlLang, type LocaleMeta, type Translator } from '../i18n/index.ts';
import { Icon, Sheet } from '../ui/index.ts';
import './pickers.css';

export interface LanguagePickerProps {
  readonly t: Translator;
  readonly onSelect: (locale: LocaleMeta<string>) => void;
}

/** One button with the current language; all of them wait in a sheet, each in its own script. */
export function LanguagePicker({ t, onSelect }: LanguagePickerProps): ReactElement {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="wtp-theme-btn wtp-theme-btn--label"
        aria-haspopup="dialog"
        aria-label={t('languages.open', { name: t.meta.nativeName })}
        onClick={() => setOpen(true)}
      >
        <Icon name="globe" size={22} />
        <span>{t.meta.nativeName}</span>
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t('languages.title')}
        description={t('languages.subtitle')}
        closeLabel={t('common.close')}
      >
        <div className="wtp-lang-grid" role="group" aria-label={t('languages.title')}>
          {Object.values(LOCALE_METADATA).map((item) => (
            <button
              key={item.code}
              type="button"
              className="wtp-lang-option"
              data-locale={item.code}
              aria-pressed={item.code === t.locale}
              onClick={() => {
                setOpen(false);
                onSelect(item);
              }}
            >
              <span className="wtp-lang-native" lang={htmlLang(item.bcp47)}>
                {item.nativeName}
              </span>
              <span className="wtp-lang-meta">
                {item.englishName !== item.nativeName ? <span lang="en">{item.englishName}</span> : null}
                {item.beta ? <span className="wtp-lang-beta">{t('languages.beta')}</span> : null}
              </span>
            </button>
          ))}
        </div>
        <p className="wtp-picker-note">{t('languages.betaHint')}</p>
      </Sheet>
    </>
  );
}
