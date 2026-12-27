import { render } from '@testing-library/react';
import L from 'leaflet';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { LeafletReportsMap } from './LeafletReportsMap.tsx';
import type { PublicReport } from './publicReports.ts';

const t = createTranslator('en');
const at = (id: string, lat: number): PublicReport => ({
  id,
  type: 'POTHOLE',
  lat,
  lng: 77.2,
  status: 'CONFIRMED',
  reportedDate: '2026-12-26',
  label: 'reported by a walker',
});

afterEach(() => vi.restoreAllMocks());

describe('LeafletReportsMap', () => {
  it('opens at the newest report, then leaves the view alone when panning loads others', () => {
    const { rerender } = render(<LeafletReportsMap t={t} reports={[]} />);
    const setView = vi.spyOn(L.Map.prototype, 'setView').mockReturnThis();
    rerender(<LeafletReportsMap t={t} reports={[at('a', 18.52), at('b', 28.62)]} />);
    expect(setView).toHaveBeenCalledExactlyOnceWith([18.52, 77.2], 15, { animate: false });
    rerender(<LeafletReportsMap t={t} reports={[at('c', 28.7), at('d', 28.71)]} />);
    expect(setView).toHaveBeenCalledTimes(1);
  });

  it('opens near the walker rather than at a report far away', () => {
    const setView = vi.spyOn(L.Map.prototype, 'setView');
    const pune = { lat: 18.52, lng: 73.86 };
    const { rerender } = render(<LeafletReportsMap t={t} reports={[at('a', 28.61)]} center={pune} />);
    expect(setView.mock.lastCall?.[0]).toEqual([18.52, 73.86]);
    const calls = setView.mock.calls.length;
    rerender(<LeafletReportsMap t={t} reports={[at('b', 28.7)]} center={pune} />);
    expect(setView).toHaveBeenCalledTimes(calls);
  });

  it('credits Leaflet and OpenStreetMap without a flag', () => {
    const { container } = render(<LeafletReportsMap t={t} reports={[]} />);
    const credit = container.querySelector('.leaflet-control-attribution');
    expect(credit).toHaveTextContent(/Leaflet.*OpenStreetMap/);
    expect(credit?.querySelector('svg')).toBeNull();
  });

  it('centres once per selected report', () => {
    const reports = [at('a', 28.61), at('b', 28.62)];
    const { rerender } = render(<LeafletReportsMap t={t} reports={reports} />);
    const setView = vi.spyOn(L.Map.prototype, 'setView').mockReturnThis();
    rerender(<LeafletReportsMap t={t} reports={reports} selectedReportId="b" />);
    rerender(<LeafletReportsMap t={t} reports={[...reports, at('c', 28.63)]} selectedReportId="b" />);
    expect(setView).toHaveBeenCalledTimes(1);
  });
});
