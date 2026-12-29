import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createTranslator } from '../../i18n';
import { TesterSteps } from './TesterSteps';

describe('TesterSteps', () => {
  it('gives the three steps in the order Google needs them', () => {
    render(<TesterSteps t={createTranslator('en')} />);
    const steps = screen.getAllByRole('listitem').map((item) => item.querySelector('a')?.getAttribute('href'));
    expect(steps).toEqual([
      'https://groups.google.com/g/walktheplot/about',
      'https://play.google.com/apps/testing/in.stubdevs.wtp',
      'https://play.google.com/store/apps/details?id=in.stubdevs.wtp',
    ]);
  });

  it('asks for no email here and links to the privacy policy', () => {
    render(<TesterSteps t={createTranslator('en')} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy.html');
  });
});
