import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Account, FakeGoogleSignIn, type AccountApi } from '../../account/index.ts';
import { ActivityLog, InMemoryActivityStore, localDate, readSettings } from '../../activity/index.ts';
import { createTranslator } from '../../i18n/index.ts';
import { FakeNotifier } from '../../platform/notify/index.ts';
import { ProfilePage } from './ProfilePage.tsx';

const en = createTranslator('en');
const NOW = Date.now();

function setup(notifier = new FakeNotifier(false, 'denied')) {
  const log = new ActivityLog(
    new InMemoryActivityStore(),
    () => null,
    () => NOW,
  );
  const onSettingsChanged = vi.fn(async () => ({ inexact: false }));
  render(
    <ProfilePage
      t={en}
      storage={localStorage}
      log={log}
      notifier={notifier}
      onBack={vi.fn()}
      onFreeWalk={vi.fn()}
      onSettingsChanged={onSettingsChanged}
    />,
  );
  return { log, onSettingsChanged };
}

afterEach(() => localStorage.clear());

describe('ProfilePage', () => {
  it('starts empty, then shows today and the streak as walks arrive', async () => {
    const { log } = setup();
    expect(await screen.findByText(en('habits.noWalksYet'))).toBeInTheDocument();
    await log.addActivity({ from: NOW - 700_000, to: NOW, steps: 1000, activeSeconds: 700 });
    await log.endWalk(700);
    expect(await screen.findByText(en('habits.goalReached'))).toBeInTheDocument();
    expect(screen.getAllByText(en('habits.streakDays', { count: 1 })).length).toBeGreaterThan(0);
  });

  it('saves the height and plans notifications again', async () => {
    const { onSettingsChanged } = setup();
    const field = await screen.findByLabelText(en('habits.height'));
    fireEvent.change(field, { target: { value: '180' } });
    fireEvent.blur(field);
    expect(readSettings(localStorage).heightCm).toBe(180);
    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
  });

  it('turns a nudge off and keeps reminders to the app on the web', async () => {
    setup();
    expect(await screen.findAllByText(en('habits.remindersAppOnly'))).toHaveLength(2);
    expect(screen.getByRole('switch', { name: en('habits.nudgeStreak') })).toBeDisabled();
  });

  it('lets the app add a reminder once notifications are allowed', async () => {
    setup(new FakeNotifier(true, 'prompt'));
    fireEvent.click(await screen.findByRole('button', { name: en('habits.addReminder') }));
    await waitFor(() => expect(readSettings(localStorage).reminders).toHaveLength(1));
    fireEvent.click(screen.getByRole('switch', { name: en('habits.nudgeWeekly') }));
    expect(readSettings(localStorage).nudges.weekly).toBe(false);
  });

  it('clears the walks on this phone after asking', async () => {
    const { log } = setup();
    await log.addActivity({ from: NOW - 700_000, to: NOW, steps: 1000, activeSeconds: 700 });
    fireEvent.click(await screen.findByRole('button', { name: en('habits.clearData') }));
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: en('common.delete') }));
    await waitFor(async () => expect(await log.read()).toEqual({}));
    expect(await screen.findByText(en('habits.noWalksYet'))).toBeInTheDocument();
  });

  it('shows nothing about accounts while they are switched off', async () => {
    setup();
    await screen.findByText(en('habits.noWalksYet'));
    expect(screen.queryByText(en('habits.account'))).toBeNull();
  });

  it('adds other devices once signed in, takes their height, and signs out before clearing', async () => {
    const today = localDate(NOW);
    const other = { date: today, steps: 500, activeSeconds: 300, walks: 1, casesSolved: 0, longestWalkSeconds: 300 };
    const api = {
      signInWithGoogle: vi.fn(async () => ({
        token: 'made-up',
        expiresAt: '2027-03-31T00:00:00Z',
        account: { createdAt: '2026-12-31T00:00:00Z', heightCm: 175 },
      })),
      signOut: vi.fn(async () => undefined),
      getAccount: vi.fn(async () => ({ createdAt: '2026-12-31T00:00:00Z', heightCm: 175 })),
      listDays: vi.fn(async () => ({ days: [other] })),
      getProgress: vi.fn(async () => ({ solvedCases: [] })),
    } as unknown as AccountApi;
    const log = new ActivityLog(new InMemoryActivityStore());
    const account = new Account({ api, google: new FakeGoogleSignIn(), log, storage: localStorage });
    render(
      <ProfilePage t={en} storage={localStorage} log={log} account={account} onBack={vi.fn()} onFreeWalk={vi.fn()} />,
    );
    fireEvent.click(await screen.findByRole('button', { name: en('habits.signIn') }));
    expect(await screen.findByText(en('habits.synced'))).toBeInTheDocument();
    expect(screen.getAllByText('500').length).toBeGreaterThan(0);
    expect(screen.getByLabelText(en('habits.height'))).toHaveValue(175);
    expect(screen.getByText(en('habits.profileLeadSignedIn'))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: en('habits.clearData') }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText(en('habits.clearConfirmSignedIn'))).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: en('common.delete') }));
    expect(await screen.findByText(en('habits.noWalksYet'))).toBeInTheDocument();
    expect(api.signOut).toHaveBeenCalledWith('made-up');
    expect(screen.getByRole('button', { name: en('habits.signIn') })).toBeInTheDocument();
  });
});
