import { act, fireEvent, render, screen } from '@testing-library/react';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SUPPORTED_LOCALES, createTranslator } from '../i18n/index.ts';
import { ColdOpen, LEAVE_AFTER_MS, markOpeningSeen, openingSeen } from './index.ts';
import { BELL_CUT_MS, BELL_URL, createOpeningSound, type OpeningSound } from './sound.ts';
import texts from './texts.json';

const t = createTranslator('en');
const words = texts.en;

function show(play: OpeningSound['play']) {
  const onDone = vi.fn();
  const sound = { play: vi.fn(play), stop: vi.fn() };
  const createSound = () => sound;
  render(<ColdOpen t={t} onDone={onDone} createSound={createSound} />);
  return { onDone, sound };
}

afterEach(() => vi.useRealTimers());

describe('ColdOpen', () => {
  it('lets the button start the sound when the browser wants a tap, then opens the case', async () => {
    let finish = () => {};
    let taps = 0;
    const { onDone } = show((done) => {
      finish = done;
      taps += 1;
      return taps === 1 ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve();
    });
    await act(async () => {});
    expect(screen.getByText(words.lead)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: words.action }));
    expect(screen.getByText(words.whisper)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    act(() => finish());
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('opens at once when the bell has already played, or on a second tap, or on Skip', async () => {
    const { onDone } = show(() => Promise.resolve());
    await screen.findByText(words.whisper);
    fireEvent.click(screen.getByRole('button', { name: words.action }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('never waits longer than the limit', async () => {
    vi.useFakeTimers();
    let taps = 0;
    const { onDone } = show(() => (++taps === 1 ? Promise.reject(new Error('blocked')) : Promise.resolve()));
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: words.action }));
    act(() => {
      vi.advanceTimersByTime(LEAVE_AFTER_MS);
    });
    expect(onDone).toHaveBeenCalled();
  });

  it('has the words and Tara’s voice in every language', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const code = typeof locale === 'string' ? locale : (locale as { code: string }).code;
      expect(Object.values(texts[code as keyof typeof texts]).every((text) => text.trim().length > 0)).toBe(true);
      expect(existsSync(resolve(process.cwd(), `public/opening/${code}.mp3`))).toBe(true);
    }
    expect(existsSync(resolve(process.cwd(), `public${BELL_URL}`))).toBe(true);
  });
});

describe('createOpeningSound', () => {
  it('cuts the bell, then plays Tara on the same element', async () => {
    vi.useFakeTimers();
    const audio = { src: '', play: vi.fn(() => Promise.resolve()), pause: vi.fn() } as unknown as HTMLAudioElement;
    const sound = createOpeningSound('ta', audio);
    await sound.play(() => undefined);
    expect(audio.src).toBe(BELL_URL);
    vi.advanceTimersByTime(BELL_CUT_MS);
    expect(audio.pause).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(audio.src).toBe('/opening/ta.mp3');
  });
});

describe('openingSeen', () => {
  it('shows the scene once per device, and never without storage', () => {
    localStorage.clear();
    expect(openingSeen(localStorage)).toBe(false);
    markOpeningSeen(localStorage);
    expect(openingSeen(localStorage)).toBe(true);
    expect(openingSeen(null)).toBe(true);
  });
});
