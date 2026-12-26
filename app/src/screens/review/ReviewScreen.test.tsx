import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { ReviewScreen, type Report } from './index.ts';

const en = createTranslator('en');
const hi = createTranslator('hi');

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    id: 'r-1',
    type: 'POTHOLE',
    lat: 28.6139,
    lng: 77.209,
    accuracyM: 18,
    note: 'Near banyan tree',
    status: 'DRAFT',
    isDemo: false,
    createdAt: '2026-12-26T09:30:00Z',
    version: 2,
    ...overrides,
  };
}

describe('ReviewScreen', () => {
  it('renders draft, confirmed, deleted status pills and demo badge', () => {
    const reports: Report[] = [
      makeReport({ id: 'r-draft', status: 'DRAFT', isDemo: true, accuracyM: 12 }),
      makeReport({ id: 'r-conf', status: 'CONFIRMED', type: 'STREETLIGHT' }),
      makeReport({ id: 'r-del', status: 'DELETED', type: 'GARBAGE' }),
    ];

    render(<ReviewScreen t={en} reports={reports} onPatchReport={vi.fn()} onOpenComplaint={vi.fn()} />);

    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Deleted')).toBeInTheDocument();
    expect(screen.getAllByText('Demo only').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Accuracy ±12 m')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Draft complaint' })).toBeInTheDocument();
  });

  it('warns when accuracy is over 50m or location is missing', () => {
    const reports: Report[] = [
      makeReport({ id: 'r-wide', accuracyM: 78 }),
      makeReport({ id: 'r-miss', lat: null, lng: null, accuracyM: null }),
    ];

    render(<ReviewScreen t={en} reports={reports} onPatchReport={vi.fn()} onOpenComplaint={vi.fn()} />);

    expect(screen.getByText(en('review.lowAccuracyWarning', { meters: 50 }))).toBeInTheDocument();
    expect(screen.getByText(en('review.missingLocationWarning'))).toBeInTheDocument();
  });

  it('opens sheet editor, edits problem type, note (<=300 chars), coordinates, and saves patch', async () => {
    const onPatch = vi.fn().mockResolvedValue(undefined);
    const report = makeReport({ id: 'r-edit', note: 'Old note', version: 4 });

    render(<ReviewScreen t={en} reports={[report]} onPatchReport={onPatch} onOpenComplaint={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Garbage' }));

    const noteField = within(dialog).getByLabelText(/Short note/);
    const longNote = 'x'.repeat(340);
    fireEvent.change(noteField, { target: { value: longNote } });
    expect((noteField as HTMLTextAreaElement).value).toHaveLength(300);

    fireEvent.change(within(dialog).getByLabelText(/lat/i), { target: { value: '28.62001' } });
    fireEvent.change(within(dialog).getByLabelText(/lng/i), { target: { value: '77.21502' } });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm report' }));

    await waitFor(() => {
      expect(onPatch).toHaveBeenCalledWith('r-edit', {
        type: 'GARBAGE',
        note: 'x'.repeat(300),
        lat: 28.62001,
        lng: 77.21502,
        status: 'CONFIRMED',
        version: 4,
      });
    });
  });

  it('opens editor instead of confirming when draft has no location', () => {
    const onPatch = vi.fn();
    render(
      <ReviewScreen
        t={en}
        reports={[makeReport({ lat: null, lng: null, accuracyM: null })]}
        onPatchReport={onPatch}
        onOpenComplaint={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Confirm report' }));
    expect(onPatch).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Confirm report' })).toBeDisabled();
  });

  it('requires confirmation before deleting a draft and passes optimistic lock version', async () => {
    const onPatch = vi.fn().mockResolvedValue(undefined);
    render(
      <ReviewScreen
        t={en}
        reports={[makeReport({ id: 'r-del', version: 7 })]}
        onPatchReport={onPatch}
        onOpenComplaint={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onPatch).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete draft' }));

    await waitFor(() => {
      expect(onPatch).toHaveBeenCalledWith('r-del', {
        status: 'DELETED',
        version: 7,
      });
    });
  });

  it('invokes onOpenComplaint for confirmed report', () => {
    const onOpenComplaint = vi.fn();
    const confirmed = makeReport({ id: 'r-ok', status: 'CONFIRMED' });

    render(<ReviewScreen t={en} reports={[confirmed]} onPatchReport={vi.fn()} onOpenComplaint={onOpenComplaint} />);

    fireEvent.click(screen.getByRole('button', { name: 'Draft complaint' }));
    expect(onOpenComplaint).toHaveBeenCalledWith(confirmed);
  });

  it('shows inline error on patch failure (including conflict)', async () => {
    const onPatch = vi.fn().mockRejectedValue({ status: 409 });

    render(<ReviewScreen t={en} reports={[makeReport()]} onPatchReport={onPatch} onOpenComplaint={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Confirm report' }));

    await waitFor(() => {
      expect(screen.getByText(en('review.conflictError'))).toBeInTheDocument();
    });
  });

  it('renders loading, empty, offline, and error states', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <ReviewScreen t={en} reports={[]} state="loading" onPatchReport={vi.fn()} onOpenComplaint={vi.fn()} />,
    );
    expect(screen.getByText(en('common.loading'))).toBeInTheDocument();

    rerender(<ReviewScreen t={en} reports={[]} state="ready" onPatchReport={vi.fn()} onOpenComplaint={vi.fn()} />);
    expect(screen.getByText(en('review.emptyTitle'))).toBeInTheDocument();

    rerender(
      <ReviewScreen
        t={en}
        reports={[makeReport()]}
        state="offline"
        onPatchReport={vi.fn()}
        onOpenComplaint={vi.fn()}
      />,
    );
    expect(screen.getByText(en('offline.bannerTitle'))).toBeInTheDocument();

    rerender(
      <ReviewScreen
        t={en}
        reports={[]}
        state="error"
        onRetry={onRetry}
        onPatchReport={vi.fn()}
        onOpenComplaint={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: en('common.retry') }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('translates UI fully using the provided Hindi translator', () => {
    render(
      <ReviewScreen
        t={hi}
        reports={[makeReport({ status: 'DRAFT' })]}
        onPatchReport={vi.fn()}
        onOpenComplaint={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: hi('review.title') })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: hi('review.confirmAction') })).toBeInTheDocument();
  });
});
