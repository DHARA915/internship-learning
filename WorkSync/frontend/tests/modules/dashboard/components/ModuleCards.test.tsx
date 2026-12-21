import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ModuleCards } from '@/modules/dashboard/components/ModuleCards';
import type { ModuleCard } from '@/modules/dashboard/types/mainDashboard.types';

const card = (patch: Partial<ModuleCard> = {}): ModuleCard => ({ key: 'leave', label: 'Leave Balance', value: '7', hint: 'days available', to: '/leave/dashboard', ...patch });
const renderWith = (modules: ModuleCard[]) => render(<MemoryRouter><ModuleCards modules={modules} /></MemoryRouter>);

describe('ModuleCards', () => {
  it('shows an empty state when no module reaches the viewer', () => {
    renderWith([]);
    expect(screen.getByText('No modules to show yet')).toBeInTheDocument();
  });

  it('shows a card per module, each linking to that module\'s own Dashboard', () => {
    renderWith([card(), card({ key: 'project', label: 'My Tasks', value: '5', hint: '1 overdue', to: '/project/dashboard' })]);
    expect(screen.getByText('Leave Balance')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('My Tasks')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /My Tasks/ })).toHaveAttribute('href', '/project/dashboard');
  });
});
