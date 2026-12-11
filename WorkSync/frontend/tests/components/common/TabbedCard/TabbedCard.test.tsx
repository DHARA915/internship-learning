import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { TabbedCard } from '@/components/common/TabbedCard/TabbedCard';

const TABS = [{ value: 'one', label: 'One' }, { value: 'two', label: 'Two' }] as const;
const Where = () => <p data-testid="url">{useLocation().search}</p>;
const setup = (url: string) => render(
  <MemoryRouter initialEntries={[url]}>
    <TabbedCard tabs={TABS} label="Lists" title="Page">{(tab) => <p>Panel {tab}</p>}</TabbedCard>
    <Where />
  </MemoryRouter>,
);

describe('TabbedCard', () => {
  it('opens the tab named in ?tab=, and keeps the chosen tab in the URL', async () => {
    setup('/x?tab=two');
    expect(screen.getByRole('heading', { name: 'Page' })).toBeInTheDocument();
    expect(screen.getByText('Panel two')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'One' }));
    expect(screen.getByText('Panel one')).toBeInTheDocument();
    expect(screen.getByTestId('url')).toHaveTextContent('?tab=one');
  });

  it('falls back to the first tab for an unknown or hidden tab', () => {
    setup('/x?tab=secret');
    expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Panel one')).toBeInTheDocument();
  });
});
