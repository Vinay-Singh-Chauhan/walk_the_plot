import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ManualMotionSource } from '../../platform/motion/index.ts';
import { DebugScreen } from './DebugScreen.tsx';
import type { DebugSensors, MicTap } from './sensors.ts';

function fakeGeolocation(onWatch: (ok: PositionCallback, fail: PositionErrorCallback) => void): Geolocation {
  return {
    watchPosition: vi.fn((ok: PositionCallback, fail?: PositionErrorCallback | null) => {
      onWatch(ok, fail ?? (() => undefined));
      return 7;
    }),
    clearWatch: vi.fn(),
    getCurrentPosition: vi.fn(),
  } as unknown as Geolocation;
}

function position(accuracy: number): GeolocationPosition {
  return { coords: { accuracy, latitude: 12.97, longitude: 77.59 }, timestamp: Date.now() } as GeolocationPosition;
}

function sensors(overrides: Partial<DebugSensors> = {}): DebugSensors {
  return {
    motionAvailable: () => true,
    motion: () => new ManualMotionSource(),
    openMic: () => Promise.reject(new DOMException('no', 'NotAllowedError')),
    geolocation: undefined,
    ...overrides,
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('DebugScreen', () => {
  it('starts with every sensor idle and says nothing is saved', () => {
    render(<DebugScreen sensors={sensors()} />);
    expect(screen.getByRole('heading', { name: 'Sensor check' })).toBeTruthy();
    expect(screen.getAllByText('Not started')).toHaveLength(3);
    expect(screen.getByText(/Nothing on this page is recorded, saved or sent/)).toBeTruthy();
  });

  it('shows live step counts from the motion source', async () => {
    const source = new ManualMotionSource();
    render(<DebugScreen sensors={sensors({ motion: () => source })} />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start motion' }));
    });
    act(() => {
      for (let t = 0; t <= 6000; t += 20) source.emit(t, 0, 0, 9.81 + 3 * Math.sin((2 * Math.PI * 2 * t) / 1000));
      vi.advanceTimersByTime(300);
    });

    expect(screen.getByText('Live')).toBeTruthy();
    expect(screen.getByText('Motion works.')).toBeTruthy();
    expect(screen.getByText('50')).toBeTruthy(); // Hz
  });

  it('says so when motion access is denied', async () => {
    const denied = { requestAccess: async () => 'denied' as const, start: () => () => undefined };
    render(<DebugScreen sensors={sensors({ motion: () => denied })} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start motion' }));
    });
    expect(screen.getByText('Permission denied')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('says motion is not available on a device without the sensor API', () => {
    render(<DebugScreen sensors={sensors({ motionAvailable: () => false })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start motion' }));
    expect(screen.getByText('Not available here')).toBeTruthy();
  });

  it('shows the microphone level and stops the mic on Stop', async () => {
    const tap: MicTap = { read: () => [0.5, -0.5, 0.5, -0.5], stop: vi.fn() };
    render(<DebugScreen sensors={sensors({ openMic: async () => tap })} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start microphone' }));
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(screen.getByRole('meter', { name: 'Microphone level' }).getAttribute('aria-valuenow')).toBe('90');
    expect(screen.getByText('The microphone hears you.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Stop microphone' }));
    expect(tap.stop).toHaveBeenCalled();
  });

  it('reports a denied microphone', async () => {
    render(<DebugScreen sensors={sensors()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start microphone' }));
    });
    expect(screen.getByText('Permission denied')).toBeTruthy();
  });

  it('shows GPS accuracy but never the position', () => {
    const geolocation = fakeGeolocation((ok) => ok(position(12)));
    const { container } = render(<DebugScreen sensors={sensors({ geolocation })} />);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Start location' }));
    });

    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('Precise enough to place a report.')).toBeTruthy();
    expect(container.textContent).not.toMatch(/12\.97|77\.59/);
  });

  it('marks rough GPS and a missing GPS', () => {
    const geolocation = fakeGeolocation((ok) => ok(position(180)));
    render(<DebugScreen sensors={sensors({ geolocation })} />);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Start location' }));
    });
    expect(screen.getByText('Too rough for a report yet. Step outside.')).toBeTruthy();
  });

  it('says when location is not available', () => {
    render(<DebugScreen sensors={sensors({ geolocation: undefined })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start location' }));
    expect(screen.getByText('Not available here')).toBeTruthy();
  });
});
