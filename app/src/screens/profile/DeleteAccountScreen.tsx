import type { ReactElement, ReactNode } from 'react';
import type { Translator } from '../../i18n/index.ts';
import { Button, Icon, ScreenShell } from '../../ui/index.ts';
import './profile.css';

const CONTACT = 'stubdevs@gmail.com';

export interface DeleteAccountScreenProps {
  readonly t: Translator;
  readonly onHome: () => void;
  /** The account section, for deleting only. */
  readonly children: ReactNode;
}

/** Where Google Play sends people who want their account gone, also without the app. */
export function DeleteAccountScreen({ t, onHome, children }: DeleteAccountScreenProps): ReactElement {
  const stage = (
    <header className="wtp-profile-stage">
      <div className="wtp-profile-stage-top">
        <Button variant="secondary" icon={<Icon name="arrow-left" size={20} />} onClick={onHome}>
          {t('habits.backHome')}
        </Button>
      </div>
      <div className="wtp-profile-hero">
        <h1 className="wtp-profile-title">{t('habits.deletePageTitle')}</h1>
        <p className="wtp-profile-lead">{t('habits.deletePageBody')}</p>
      </div>
    </header>
  );

  return (
    <ScreenShell variant="split" stage={stage} glassDock={false} className="wtp-profile-shell">
      {children}
      <p className="wtp-profile-hint">{t('habits.deletePageKept', { email: CONTACT })}</p>
      {/* The policy is in English only, so its name is too. */}
      <a className="wtp-profile-link" href="/privacy.html" lang="en">
        Privacy Policy
      </a>
    </ScreenShell>
  );
}
