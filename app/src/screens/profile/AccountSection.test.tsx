import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AccountState, GoogleSignIn } from '../../account/index.ts';
import { createTranslator } from '../../i18n/index.ts';
import { AccountSection } from './AccountSection.tsx';

const en = createTranslator('en');
const OUT: AccountState = {
  signedIn: false,
  email: null,
  busy: false,
  sync: 'idle',
  notice: null,
  others: {},
  heightRevision: 0,
};
const BUTTON: GoogleSignIn = { kind: 'button', getIdToken: vi.fn(), forget: vi.fn() };

function show(state: Partial<AccountState> = {}, google: GoogleSignIn = BUTTON) {
  const on = { onSignIn: vi.fn(), onIdToken: vi.fn(), onSignOut: vi.fn(), onDelete: vi.fn(), onRetry: vi.fn() };
  render(<AccountSection t={en} state={{ ...OUT, ...state }} google={google} {...on} />);
  return on;
}

describe('AccountSection', () => {
  it('offers sign-in as optional', () => {
    const { onSignIn } = show();
    expect(screen.getByText(en('habits.accountLead'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: en('habits.signIn') }));
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  it('waits while signing in', () => {
    show({ busy: true });
    expect(screen.getByRole('button', { name: en('habits.signIn') })).toBeDisabled();
  });

  it('shows who is signed in and that walks are backed up', () => {
    const { onSignOut } = show({ signedIn: true, email: 'walker@example.com', sync: 'synced' });
    expect(screen.getByText('Signed in as walker@example.com')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(en('habits.synced'));
    fireEvent.click(screen.getByRole('button', { name: en('habits.signOut') }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('offers another try when the backup fails', () => {
    const { onRetry } = show({ signedIn: true, sync: 'failed' });
    expect(screen.getByText(en('habits.syncFailed'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: en('common.retry') }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('deletes only after asking', () => {
    const { onDelete } = show({ signedIn: true });
    fireEvent.click(screen.getByRole('button', { name: en('habits.deleteAccount') }));
    expect(onDelete).not.toHaveBeenCalled();
    const sheet = screen.getByRole('dialog');
    expect(within(sheet).getByText(en('habits.deleteConfirm'))).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: en('habits.deleteAccount') }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['failed', 'habits.signInFailed'],
    ['unavailable', 'habits.signInUnavailable'],
    ['expired', 'habits.signInAgain'],
    ['deleteFailed', 'habits.deleteFailed'],
  ] as const)('explains %s', (notice, key) => {
    show({ notice });
    expect(screen.getByRole('alert')).toHaveTextContent(en(key));
  });

  it('lets Google draw its button on the web, and retries when it cannot load', async () => {
    const draw = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    const { onIdToken } = show({}, { kind: 'widget', draw, forget: vi.fn() });
    fireEvent.click(await screen.findByRole('button', { name: en('common.retry') }));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(draw).toHaveBeenLastCalledWith(expect.any(HTMLElement), { locale: en.meta.bcp47, onIdToken });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
