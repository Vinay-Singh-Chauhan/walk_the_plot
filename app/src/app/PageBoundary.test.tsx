import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PageBoundary } from './PageBoundary.tsx';

afterEach(() => vi.restoreAllMocks());

function Broken(): never {
  throw new Error('chunk missing');
}

it('shows the fallback for a broken page and recovers on the next one', () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const { rerender } = render(
    <PageBoundary resetKey="review" fallback={<p>way out</p>}>
      <Broken />
    </PageBoundary>,
  );
  expect(screen.getByText('way out')).toBeInTheDocument();
  rerender(
    <PageBoundary resetKey="welcome" fallback={<p>way out</p>}>
      <p>home</p>
    </PageBoundary>,
  );
  expect(screen.getByText('home')).toBeInTheDocument();
});
