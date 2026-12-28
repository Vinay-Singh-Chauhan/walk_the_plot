import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { createTranslator } from '../../i18n';
import { PLAY_TEST_URL, TesterSignup } from './TesterSignup';

const t = createTranslator('en');

function send(signUp: (email: string) => Promise<void>, email: string) {
  render(<TesterSignup t={t} signUp={signUp} />);
  fireEvent.change(screen.getByLabelText('Google account email'), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign up to test' }));
}

describe('TesterSignup', () => {
  it('sends the email once and then shows how to join on Google Play', async () => {
    const signUp = vi.fn(async () => undefined);
    send(signUp, ' asha@example.com ');

    expect(await screen.findByRole('heading', { name: 'Thanks, you are signed up' })).toHaveFocus();
    expect(signUp).toHaveBeenCalledExactlyOnceWith('asha@example.com');
    expect(screen.getByRole('link', { name: 'Open the Google Play test page' })).toHaveAttribute('href', PLAY_TEST_URL);
  });

  it.each(['', 'asha', 'asha@gmail', 'a@example.com, b@example.com'])('asks again for "%s"', (email) => {
    const signUp = vi.fn(async () => undefined);
    send(signUp, email);

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a full email address');
    expect(screen.getByLabelText('Google account email')).toHaveFocus();
    expect(signUp).not.toHaveBeenCalled();
  });

  it.each([
    [new ApiError(429, null, 3600), 'Too many sign-ups'],
    [new ApiError(400, null), 'Enter a full email address'],
    [new TypeError('Failed to fetch'), 'Could not sign you up'],
  ])('keeps the email and explains when %s', async (cause, message) => {
    send(() => Promise.reject(cause), 'asha@example.com');

    expect(await screen.findByText(new RegExp(message))).toBeVisible();
    expect(screen.getByLabelText('Google account email')).toHaveValue('asha@example.com');
    expect(screen.getByRole('button', { name: 'Sign up to test' })).toBeEnabled();
  });

  it('links to the privacy policy next to the button', () => {
    render(<TesterSignup t={t} signUp={async () => undefined} />);
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy.html');
  });
});
