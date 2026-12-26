import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { ComplaintScreen, type ComplaintLanguageOption, type Report } from './index.ts';

const en = createTranslator('en');
const hi = createTranslator('hi');

const sampleReport: Report = {
  id: 'r-10',
  type: 'STREETLIGHT',
  lat: 28.6139,
  lng: 77.209,
  accuracyM: 14,
  note: 'Corner pole near park gate',
  status: 'CONFIRMED',
  isDemo: false,
  createdAt: '2026-12-26T09:00:00Z',
  version: 2,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ComplaintScreen', () => {
  it('renders editable complaint text, review hint, and calls onChangeText and onBack', () => {
    const onChangeText = vi.fn();
    const onBack = vi.fn();

    render(
      <ComplaintScreen
        t={en}
        report={sampleReport}
        text="Initial complaint text."
        onChangeText={onChangeText}
        onGenerate={vi.fn()}
        onBack={onBack}
      />,
    );

    const textarea = screen.getByRole('textbox');
    expect(textarea).toHaveValue('Initial complaint text.');
    expect(screen.getByText(en('complaint.editHint'))).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: 'Updated complaint text.' } });
    expect(onChangeText).toHaveBeenCalledWith('Updated complaint text.');

    fireEvent.click(screen.getByRole('button', { name: en('common.back') }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('supports custom language list and triggers onGenerate with selected language', async () => {
    const onGenerate = vi.fn().mockResolvedValue({ text: 'Generated Tamil text', language: 'ta' });
    const onChangeLanguage = vi.fn();
    const languages: ComplaintLanguageOption[] = [
      { code: 'hi', label: 'हिन्दी' },
      { code: 'en', label: 'English' },
      { code: 'ta', label: 'தமிழ்' },
    ];

    render(
      <ComplaintScreen
        t={en}
        languages={languages}
        onChangeLanguage={onChangeLanguage}
        onGenerate={onGenerate}
        onBack={vi.fn()}
      />,
    );

    const select = screen.getByLabelText(en('complaint.languageLabel'));
    fireEvent.change(select, { target: { value: 'ta' } });
    expect(onChangeLanguage).toHaveBeenCalledWith('ta');

    fireEvent.click(screen.getByRole('button', { name: en('complaint.generateAction') }));

    await waitFor(() => {
      expect(onGenerate).toHaveBeenCalledWith('ta');
      expect(screen.getByRole('textbox')).toHaveValue('Generated Tamil text');
    });
  });

  it('copies text with clipboard API and displays success toast', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<ComplaintScreen t={en} text="Please inspect the streetlight." onGenerate={vi.fn()} onBack={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: en('complaint.copyAction') }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('Please inspect the streetlight.');
      expect(screen.getByText(en('complaint.copiedMessage'))).toBeInTheDocument();
    });
  });

  it('calls custom onShare callback when provided (Capacitor hook)', async () => {
    const onShare = vi.fn().mockResolvedValue(undefined);

    render(
      <ComplaintScreen
        t={en}
        text="Please inspect the pothole."
        onGenerate={vi.fn()}
        onShare={onShare}
        onBack={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: en('complaint.shareAction') }));

    await waitFor(() => {
      expect(onShare).toHaveBeenCalledWith({
        title: en('complaint.shareTitle'),
        text: 'Please inspect the pothole.',
      });
    });
  });

  it('uses navigator.share when available and falls back safely when unavailable', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', {
      value: shareMock,
      configurable: true,
    });

    const { rerender } = render(<ComplaintScreen t={en} text="Complaint body" onGenerate={vi.fn()} onBack={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: en('complaint.shareAction') }));
    await waitFor(() => {
      expect(shareMock).toHaveBeenCalledWith({
        title: en('complaint.shareTitle'),
        text: 'Complaint body',
      });
    });

    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });

    rerender(<ComplaintScreen t={en} text="Complaint body" onGenerate={vi.fn()} onBack={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: en('complaint.shareAction') }));
    await waitFor(() => {
      expect(screen.getByText(en('complaint.shareFailed'))).toBeInTheDocument();
    });
  });

  it('renders loading, offline, error, and template fallback notices', () => {
    const { rerender } = render(<ComplaintScreen t={en} state="loading" onGenerate={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText(en('complaint.generating'))).toBeInTheDocument();

    rerender(<ComplaintScreen t={en} state="offline" isFallbackTemplate onGenerate={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText(en('offline.bannerTitle'))).toBeInTheDocument();
    expect(screen.getByText(en('complaint.templateFallbackNotice'))).toBeInTheDocument();

    rerender(<ComplaintScreen t={en} state="error" onGenerate={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getAllByText(en('complaint.errorState')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: en('common.retry') })).toBeInTheDocument();
  });

  it('renders Hindi locale labels from translator', () => {
    render(<ComplaintScreen t={hi} text="नमूना शिकायत" onGenerate={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByRole('heading', { name: hi('complaint.title') })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hi('complaint.copyAction') })).toBeInTheDocument();
  });
});
