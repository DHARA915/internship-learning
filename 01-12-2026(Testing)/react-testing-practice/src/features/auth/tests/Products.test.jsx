
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import Products from '../components/Products.jsx';

describe('Products Component', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should display loading state initially', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {}))
    );

    render(<Products />);

    expect(screen.getByText('Loading products...')).toBeInTheDocument();
  });

  it('should display products when API call is successful', async () => {
    const mockProducts = [
      { id: 1, title: 'Laptop', price: 500 },
      { id: 2, title: 'Mobile', price: 300 },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue(mockProducts),
      })
    );

    render(<Products />);

    expect(await screen.findByText('Laptop')).toBeInTheDocument();
    expect(screen.getByText('Mobile')).toBeInTheDocument();
    expect(screen.getByText('$500')).toBeInTheDocument();
    expect(screen.getByText('$300')).toBeInTheDocument();
  });

  it('should display error when API call fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network error'))
    );

    render(<Products />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Network error'
    );
  });
});
