import { useId, type ReactElement } from 'react';
import type { Translator } from '../../i18n';

/** The group's own address shows outsiders a permission error; its About page has the Join button. */
export const GROUP_URL = 'https://groups.google.com/g/walktheplot/about';
/** Google's page for joining a closed test. It works only for members of the group. */
export const PLAY_TEST_URL = 'https://play.google.com/apps/testing/in.stubdevs.wtp';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=in.stubdevs.wtp';

const STEPS = [
  { text: 'testers.joinStep', link: 'testers.joinLink', href: GROUP_URL },
  { text: 'testers.testStep', link: 'testers.testLink', href: PLAY_TEST_URL },
  { text: 'testers.installStep', link: 'testers.installLink', href: PLAY_STORE_URL },
] as const;

/** Joining happens on Google's pages, so this site never sees the email. */
export function TesterSteps({ t }: { readonly t: Translator }): ReactElement {
  const id = useId();
  return (
    <section className="dl__testers" id="testers" aria-labelledby={id}>
      <h2 id={id}>{t('testers.heading')}</h2>
      <p>{t('testers.body')}</p>
      <ol className="dl__list">
        {STEPS.map(({ text, link, href }) => (
          <li key={href}>
            <div>
              <p>{t(text)}</p>
              <a className="dl__cta" href={href} target="_blank" rel="noreferrer">
                {t(link)}
              </a>
            </div>
          </li>
        ))}
      </ol>
      <p className="dl__testers-small">
        {t('testers.note')} <a href="/privacy.html">{t('testers.privacyLink')}</a>
      </p>
    </section>
  );
}
