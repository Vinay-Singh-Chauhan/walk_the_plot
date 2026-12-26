import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { PermissionsScreen, type PermissionsScreenProps } from './PermissionsScreen.tsx';

const en = createTranslator('en');

function setup(overrides: Partial<PermissionsScreenProps> = {}) {
  const props = {
    t: en,
    permissions: { motion: 'pending', microphone: 'pending', location: 'pending' } as const,
    onRequestPermission: vi.fn(),
    onConfirmWalk: vi.fn(),
    onBack: vi.fn(),
    ...overrides,
  };
  render(<PermissionsScreen {...props} />);
  return props;
}

const button = (name: string) => screen.getByRole('button', { name });

describe('PermissionsScreen', () => {
  it('asks for each permission only from its own tap', () => {
    const props = setup();
    expect(props.onRequestPermission).not.toHaveBeenCalled();
    fireEvent.click(button(en('permissions.motion.allow')));
    fireEvent.click(button(en('permissions.microphone.allow')));
    fireEvent.click(button(en('permissions.location.allow')));
    for (const kind of ['motion', 'microphone', 'location'] as const) {
      expect(props.onRequestPermission).toHaveBeenCalledWith(kind);
    }
    expect(props.onRequestPermission).toHaveBeenCalledTimes(3);
  });

  it('gives every denied permission a fallback and still lets the walk go on', () => {
    setup({ permissions: { motion: 'denied', microphone: 'denied', location: 'denied' } });
    expect(screen.getByText(en('permissions.motion.fallback'))).toBeInTheDocument();
    expect(screen.getByText(en('permissions.microphone.fallback'))).toBeInTheDocument();
    expect(screen.getByText(en('permissions.location.fallback'))).toBeInTheDocument();
    fireEvent.click(button(en('permissions.continueWithout')));
    expect(screen.getByText(en('safety.motto'))).toBeInTheDocument();
  });

  it('starts the walk only after the safety check is accepted', () => {
    const props = setup({ step: 'safety' });
    const start = button(en('safety.confirmAction'));
    expect(start).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: en('safety.acknowledgement') }));
    expect(start).toBeEnabled();
    fireEvent.click(start);
    expect(props.onConfirmWalk).toHaveBeenCalledTimes(1);
  });

  it('goes back from safety to permissions, then leaves', () => {
    const props = setup();
    fireEvent.click(button(en('permissions.allowAll')));
    fireEvent.click(button(en('safety.backAction')));
    expect(screen.getByText(en('permissions.title'))).toBeInTheDocument();
    expect(props.onBack).not.toHaveBeenCalled();
    fireEvent.click(button(en('common.back')));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });
});
