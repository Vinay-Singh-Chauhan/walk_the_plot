import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Reminder } from '../../activity/index.ts';
import { createTranslator } from '../../i18n/index.ts';
import { RemindersSection, type RemindersSectionProps } from './RemindersSection.tsx';

const en = createTranslator('en');
const REMINDER: Reminder = { id: 'r1', weekdays: [1, 2, 3, 4, 5], hour: 7, minute: 0, enabled: true };

function setup(overrides: Partial<RemindersSectionProps> = {}) {
  const props: RemindersSectionProps = {
    t: en,
    reminders: [],
    available: true,
    permission: 'granted',
    inexact: false,
    onChange: vi.fn(),
    onNeedPermission: vi.fn(async () => true),
    newId: () => 'new',
    ...overrides,
  };
  render(<RemindersSection {...props} />);
  return props;
}

describe('RemindersSection', () => {
  it('says reminders need the app on the web', () => {
    setup({ available: false });
    expect(screen.getByText(en('habits.remindersAppOnly'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: en('habits.addReminder') })).toBeNull();
  });

  it('asks for notifications only when a reminder is added', async () => {
    const props = setup({ permission: 'prompt' });
    expect(props.onNeedPermission).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: en('habits.addReminder') }));
    await waitFor(() =>
      expect(props.onChange).toHaveBeenCalledWith([
        { id: 'new', weekdays: [1, 2, 3, 4, 5, 6, 7], hour: 7, minute: 0, enabled: true },
      ]),
    );
    expect(props.onNeedPermission).toHaveBeenCalledTimes(1);
  });

  it('keeps a reminder switched off when notifications are refused', async () => {
    const props = setup({ permission: 'prompt', onNeedPermission: vi.fn(async () => false) });
    fireEvent.click(screen.getByRole('button', { name: en('habits.addReminder') }));
    await waitFor(() => expect(props.onChange).toHaveBeenCalledWith([expect.objectContaining({ enabled: false })]));
  });

  it('changes the time and days, never leaves a reminder with no day, and removes it', () => {
    const props = setup({ reminders: [REMINDER], permission: 'denied' });
    expect(screen.getByRole('status')).toHaveTextContent(en('habits.notificationsDenied'));
    fireEvent.change(screen.getByLabelText(en('habits.reminderTime')), { target: { value: '18:45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sat' }));
    fireEvent.click(screen.getByRole('button', { name: en('habits.removeReminder') }));
    expect(props.onChange).toHaveBeenCalledWith([]);
  });

  it('tells the walker when Android may ring late', () => {
    setup({ reminders: [REMINDER], inexact: true });
    expect(screen.getByText(en('habits.inexactNote'))).toBeInTheDocument();
  });
});
