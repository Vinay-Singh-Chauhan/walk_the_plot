import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from '../../i18n/index.ts';
import { CaseClosedScreen } from './CaseClosedScreen.tsx';

describe('CaseClosedScreen', () => {
  const en = createTranslator('en');
  const hi = createTranslator('hi');

  it('renders brass bell, closing line, stats, next-case hook, and primary/secondary actions', () => {
    const onReview = vi.fn();
    const onShowQr = vi.fn();
    const onRestart = vi.fn();
    const onOpenMap = vi.fn();
    const onNextCase = vi.fn();

    render(
      <CaseClosedScreen
        t={en}
        caseId="gayab-ghanti"
        nextCaseId="ulti-ghadi"
        onNextCase={onNextCase}
        steps={842}
        activeSeconds={545}
        cluesCount={4}
        draftsCount={3}
        onReview={onReview}
        onShowQr={onShowQr}
        onRestart={onRestart}
        onOpenMap={onOpenMap}
      />,
    );

    expect(document.querySelector('.wtp-brand-bell')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: en('cases.gayab-ghanti.title') })).toBeInTheDocument();
    expect(screen.getByText(en('cases.gayab-ghanti.closing'))).toBeInTheDocument();
    expect(screen.getByText('842')).toBeInTheDocument();
    expect(screen.getByText('9:05')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText(en('cases.ulti-ghadi.hook'))).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: en('caseClosed.reviewReportsAction') }));
    expect(onReview).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: en('caseList.startNext', { count: 2 }) }));
    expect(onNextCase).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: en('caseClosed.handoffCreate') }));
    expect(onShowQr).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: en('caseClosed.openMapAction') }));
    expect(onOpenMap).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: en('caseClosed.walkAgainAction') }));
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  it('after the last case says that every case is solved', () => {
    render(
      <CaseClosedScreen
        t={en}
        caseId="aakhri-chiraag"
        nextCaseId={null}
        onNextCase={vi.fn()}
        steps={1}
        cluesCount={1}
        draftsCount={1}
        onReview={vi.fn()}
      />,
    );
    expect(screen.getByText(en('caseList.allSolved'))).toBeInTheDocument();
  });

  it('renders D6 handoff QR ticket when qrDataUrl is provided', () => {
    render(
      <CaseClosedScreen
        t={en}
        caseId="gayab-ghanti"
        steps={400}
        cluesCount={2}
        draftsCount={2}
        qrDataUrl="data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E"
        qrVariant="phone"
        handoffExpiryHours={24}
        onReview={vi.fn()}
      />,
    );

    expect(screen.getByAltText(en('demo.qrAlt'))).toBeInTheDocument();
    expect(screen.getByText(en('demo.qrTitle'))).toBeInTheDocument();
    expect(screen.getByText(en('caseClosed.handoffExpiry', { count: 24 }))).toBeInTheDocument();
  });

  it('handles empty-reports, loading, and error states cleanly', () => {
    const onRetry = vi.fn();

    const { rerender } = render(
      <CaseClosedScreen t={en} caseId="gayab-ghanti" steps={300} cluesCount={2} draftsCount={0} onReview={vi.fn()} />,
    );
    expect(screen.getByText(en('review.emptyBody'))).toBeInTheDocument();

    rerender(
      <CaseClosedScreen
        t={en}
        caseId="gayab-ghanti"
        steps={0}
        cluesCount={0}
        draftsCount={0}
        loading
        onReview={vi.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(en('common.loading'));

    rerender(
      <CaseClosedScreen
        t={hi}
        caseId="gayab-ghanti"
        steps={100}
        cluesCount={1}
        draftsCount={1}
        errorMessage={hi('errors.network')}
        onReview={vi.fn()}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(hi('errors.network'));
    fireEvent.click(screen.getByRole('button', { name: hi('common.retry') }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('uses only --wtp-* tokens with no raw hex literals in CSS', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/screens/case-closed/case-closed.css'), 'utf8');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});
