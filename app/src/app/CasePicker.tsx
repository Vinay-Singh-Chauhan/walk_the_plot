import { useState, type ReactElement } from 'react';
import { CASE_IDS, caseNumber, isOpen, type CaseId } from '../cases/index.ts';
import type { Translator } from '../i18n/index.ts';
import { Icon, Sheet } from '../ui/index.ts';
import './pickers.css';

export interface CasePickerProps {
  readonly t: Translator;
  readonly selected: CaseId;
  readonly solved: readonly CaseId[];
  readonly onSelect: (id: CaseId) => void;
}

/** The case that "Start walking" will play. The others stay in a sheet, so the start screen shows one thing. */
export function CasePicker({ t, selected, solved, onSelect }: CasePickerProps): ReactElement {
  const [open, setOpen] = useState(false);
  const number = t('caseList.number', { count: caseNumber(selected), total: CASE_IDS.length });
  const title = t(`cases.${selected}.title`);

  return (
    <>
      <button
        type="button"
        className="wtp-case-pick"
        aria-haspopup="dialog"
        aria-label={`${number}: ${title}. ${t('caseList.open')}`}
        onClick={() => setOpen(true)}
      >
        <span className="wtp-case-pick-top">
          <span className="wtp-case-pick-number">
            {number}
            {solved.includes(selected) ? ` · ${t('caseList.solved')}` : ''}
          </span>
          <span className="wtp-case-pick-more">
            {t('caseList.open')}
            <Icon name="chevron-right" size={18} />
          </span>
        </span>
        <span className="wtp-case-pick-title">{title}</span>
        <span className="wtp-case-pick-hook">{t(`cases.${selected}.hook`)}</span>
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t('caseList.title')}
        description={solved.length === CASE_IDS.length ? t('caseList.allSolved') : undefined}
        closeLabel={t('common.close')}
      >
        <ol className="wtp-case-list">
          {CASE_IDS.map((id, index) => {
            const unlocked = isOpen(id, solved);
            const done = solved.includes(id);
            return (
              <li key={id}>
                <button
                  type="button"
                  className="wtp-case-option"
                  data-case={id}
                  data-state={done ? 'solved' : unlocked ? 'open' : 'locked'}
                  disabled={!unlocked}
                  aria-pressed={unlocked ? id === selected : undefined}
                  onClick={() => {
                    setOpen(false);
                    onSelect(id);
                  }}
                >
                  <span className="wtp-case-mark" aria-hidden="true">
                    {done ? <Icon name="check" size={20} /> : unlocked ? index + 1 : <Icon name="lock" size={18} />}
                  </span>
                  <span className="wtp-case-option-copy">
                    <span className="wtp-case-option-title">{t(`cases.${id}.title`)}</span>
                    <span className="wtp-case-option-hint">
                      {unlocked ? t(`cases.${id}.hook`) : t('caseList.locked', { count: index })}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </Sheet>
    </>
  );
}
