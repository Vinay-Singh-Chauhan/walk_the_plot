import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { MapScreen, filterPublicReports, type PublicReportCandidate } from './index.ts';

const en = createTranslator('en');
const hi = createTranslator('hi');

const mixedReports: PublicReportCandidate[] = [
  {
    id: 'pub-1',
    type: 'POTHOLE',
    lat: 28.6139,
    lng: 77.209,
    status: 'CONFIRMED',
    reportedDate: '2026-12-20',
    label: 'reported by a walker',
  },
  {
    id: 'pub-2',
    type: 'STREETLIGHT',
    lat: 28.615,
    lng: 77.211,
    status: 'FIXED',
    reportedDate: '2026-12-18',
    label: 'reported by a walker',
  },
  {
    id: 'demo-1',
    type: 'GARBAGE',
    lat: 28.614,
    lng: 77.21,
    status: 'CONFIRMED',
    reportedDate: '2026-12-21',
    label: 'reported by a walker',
    isDemo: true,
  },
  {
    id: 'draft-1',
    type: 'GARBAGE',
    lat: 28.616,
    lng: 77.212,
    status: 'DRAFT',
    reportedDate: '2026-12-22',
    label: 'reported by a walker',
  },
  {
    id: 'del-1',
    type: 'POTHOLE',
    lat: 28.617,
    lng: 77.213,
    status: 'DELETED',
    reportedDate: '2026-12-22',
    label: 'reported by a walker',
  },
];

describe('filterPublicReports', () => {
  it('excludes demo, draft, deleted, and invalid coordinate entries', () => {
    const filtered = filterPublicReports([
      ...mixedReports,
      {
        id: 'nan-1',
        type: 'POTHOLE',
        lat: Number.NaN,
        lng: 77.2,
        status: 'CONFIRMED',
        reportedDate: '2026-12-20',
        label: 'reported by a walker',
      },
    ]);

    expect(filtered.map((item) => item.id)).toEqual(['pub-1', 'pub-2']);
  });
});

describe('MapScreen', () => {
  it('defensively omits demo, draft, and deleted reports and labels entries as walker-reported', () => {
    render(<MapScreen t={en} reports={mixedReports} />);

    expect(screen.getByText(en('map.countLabel', { count: 2 }))).toBeInTheDocument();
    expect(screen.getAllByText(en('map.reportedByWalker'))).toHaveLength(2);
    expect(screen.getByText(en('map.reportType', { type: en('clues.problemTypeLabel.POTHOLE') }))).toBeInTheDocument();
    expect(
      screen.getByText(en('map.reportType', { type: en('clues.problemTypeLabel.STREETLIGHT') })),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(en('map.reportType', { type: en('clues.problemTypeLabel.GARBAGE') })),
    ).not.toBeInTheDocument();
  });

  it('filters visible reports by problem type', () => {
    render(<MapScreen t={en} reports={mixedReports} />);

    fireEvent.click(screen.getByRole('button', { name: en('clues.problemTypeLabel.STREETLIGHT') }));
    expect(screen.getByText(en('map.countLabel', { count: 1 }))).toBeInTheDocument();
    expect(
      screen.queryByText(en('map.reportType', { type: en('clues.problemTypeLabel.POTHOLE') })),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: en('map.filterAll') }));
    expect(screen.getByText(en('map.countLabel', { count: 2 }))).toBeInTheDocument();
  });

  it('fires onSelectReport and onShareReport callbacks', () => {
    const onSelectReport = vi.fn();
    const onShareReport = vi.fn();

    render(
      <MapScreen t={en} reports={[mixedReports[0]]} onSelectReport={onSelectReport} onShareReport={onShareReport} />,
    );

    fireEvent.click(screen.getByRole('button', { name: en('review.openMapAction') }));
    expect(onSelectReport).toHaveBeenCalledWith('pub-1');

    fireEvent.click(screen.getByRole('button', { name: en('map.shareComplaintAction') }));
    expect(onShareReport).toHaveBeenCalledWith(expect.objectContaining({ id: 'pub-1' }));
  });

  it('handles loading, empty, offline, and error states cleanly', () => {
    const onRetry = vi.fn();
    const { rerender } = render(<MapScreen t={en} reports={[]} state="loading" />);
    expect(screen.getByText(en('map.loading'))).toBeInTheDocument();

    rerender(<MapScreen t={en} reports={[]} state="ready" />);
    expect(screen.getByText(en('map.emptyTitle'))).toBeInTheDocument();

    rerender(<MapScreen t={en} reports={mixedReports} state="offline" />);
    expect(screen.getByText(en('offline.bannerTitle'))).toBeInTheDocument();

    rerender(<MapScreen t={en} reports={[]} state="error" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: en('map.retryAction') }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('translates UI fully with the Hindi translator', () => {
    render(<MapScreen t={hi} reports={[mixedReports[0]]} />);
    expect(screen.getByRole('heading', { name: hi('map.title') })).toBeInTheDocument();
    expect(screen.getByText(hi('map.reportedByWalker'))).toBeInTheDocument();
  });
});
