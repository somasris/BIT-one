import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('@bitone/web App foundation', () => {
  it('renders BITone and PS Core workspace label', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'BITone' })).toBeInTheDocument();
    expect(screen.getByText('PS Core')).toBeInTheDocument();
  });
});
