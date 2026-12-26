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
  it('fits the first reports, then leaves the view alone when panning loads others', () => {
    const fit = vi.spyOn(L.Map.prototype, 'fitBounds').mockReturnThis();
    const { rerender } = render(<LeafletReportsMap t={t} reports={[]} />);
    expect(fit).not.toHaveBeenCalled();
    rerender(<LeafletReportsMap t={t} reports={[at('a', 28.61), at('b', 28.62)]} />);
    expect(fit).toHaveBeenCalledTimes(1);
    rerender(<LeafletReportsMap t={t} reports={[at('c', 28.7), at('d', 28.71)]} />);
    expect(fit).toHaveBeenCalledTimes(1);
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
