import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import type { FreeWalkView } from '../../walk/free/index.ts';
import { FreeWalkScreen, type FreeWalkScreenProps } from './FreeWalkScreen.tsx';

const en = createTranslator('en');
const VIEW: FreeWalkView = {
  phase: 'ready',
  walking: false,
  manualSwitch: false,
  steps: 0,
  activeSeconds: 0,
  cadenceSpm: 0,
  wakeLockActive: false,
  screenOffWorks: false,
};

function setup(view: Partial<FreeWalkView> = {}, overrides: Partial<FreeWalkScreenProps> = {}) {
  const props: FreeWalkScreenProps = {
    t: en,
    view: { ...VIEW, ...view },
    todayBefore: 0,
    distanceM: 0,
    onStart: vi.fn(),
    onPause: vi.fn(),
    onResume: vi.fn(),
    onEnd: vi.fn(),
    onSetWalking: vi.fn(),
    onHome: vi.fn(),
    onOpenProfile: vi.fn(),
    reducedMotion: true,
    ...overrides,
  };
  render(<FreeWalkScreen {...props} />);
  return props;
}

const button = (name: string) => screen.getByRole('button', { name });

describe('FreeWalkScreen', () => {
  it('starts from the ready page, and says the switch counts minutes only', () => {
    const props = setup({}, { motionDenied: true });
    expect(screen.getByText(en('habits.freeWalkSwitchNote'))).toBeInTheDocument();
    fireEvent.click(button(en('habits.freeWalkStart')));
    expect(props.onStart).toHaveBeenCalledTimes(1);
  });

  it('shows minutes, steps and distance while walking, and pauses or ends', () => {
    const props = setup({ phase: 'active', walking: true, steps: 1234, activeSeconds: 600 }, { distanceM: 864 });
    expect(screen.getByText('1,234')).toBeInTheDocument();
    expect(screen.getByText('0.9')).toBeInTheDocument();
    expect(screen.getByText(en('habits.goalReached'))).toBeInTheDocument();
    fireEvent.click(button(en('habits.pause')));
    fireEvent.click(button(en('habits.endWalk')));
    expect(props.onPause).toHaveBeenCalledTimes(1);
    expect(props.onEnd).toHaveBeenCalledTimes(1);
  });

  it('offers the Walk and Stop switch when there is no motion sensor', () => {
    const props = setup({ phase: 'active', manualSwitch: true });
    expect(screen.getAllByText('–')).toHaveLength(2);
    fireEvent.click(button(en('walk.controls.walkSwitch')));
    expect(props.onSetWalking).toHaveBeenCalledWith(true);
  });

  it('confirms the saved walk and links to the record', () => {
    const props = setup({ phase: 'ended', activeSeconds: 900 }, { distanceM: 1500 });
    expect(screen.getByText(en('habits.walkSavedBody', { minutes: 15, km: '1.5' }))).toBeInTheDocument();
    fireEvent.click(button(en('habits.profile')));
    expect(props.onOpenProfile).toHaveBeenCalledTimes(1);
  });
});
