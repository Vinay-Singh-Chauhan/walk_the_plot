import { useState, type CSSProperties, type ReactElement } from 'react';
import type { Translator } from '../i18n/index.ts';
import { Icon, Sheet, THEMES, setTheme, useTheme } from '../ui/index.ts';
import './theme-picker.css';

/** One button for the look of the app. The new look shows at once, behind the open sheet. */
export function ThemePicker({
  t,
  showLabel = false,
}: {
  readonly t: Translator;
  readonly showLabel?: boolean;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const theme = useTheme();

  return (
    <>
      <button
        type="button"
        className={showLabel ? 'wtp-theme-btn wtp-theme-btn--label' : 'wtp-theme-btn'}
        aria-haspopup="dialog"
        aria-label={t('theme.open', { name: t(`theme.${theme}`) })}
        onClick={() => setOpen(true)}
      >
        <Icon name="palette" size={24} />
        {showLabel ? <span>{t('theme.label')}</span> : null}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('theme.title')} closeLabel={t('common.close')}>
        <div className="wtp-theme-list" role="group" aria-label={t('theme.title')}>
          {THEMES.map(({ id, swatch }) => (
            <button
              key={id}
              type="button"
              className="wtp-theme-option"
              aria-pressed={theme === id}
              data-theme-option={id}
              onClick={() => setTheme(id)}
            >
              <span
                className="wtp-theme-swatch"
                style={{ '--sky': swatch[0], '--wall': swatch[1], '--light': swatch[2] } as CSSProperties}
                aria-hidden="true"
              />
              <span className="wtp-theme-copy">
                <span className="wtp-theme-name">{t(`theme.${id}`)}</span>
                <span className="wtp-theme-hint">{t(`theme.${id}Hint`)}</span>
              </span>
              {theme === id ? <Icon name="check" size={22} /> : null}
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
