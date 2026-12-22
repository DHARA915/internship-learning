import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PoliciesDisciplinePage from '@/modules/employee/submodules/policies-discipline/pages/PoliciesDisciplinePage';

const state = vi.hoisted(() => ({ granted: null as string[] | null }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => !state.granted || state.granted.includes(key) }) }));
vi.mock('@/modules/employee/submodules/policies-discipline/components/policies/PoliciesTab', () => ({ PoliciesTab: () => <p>policies panel</p> }));
vi.mock('@/modules/employee/submodules/policies-discipline/components/faq/FaqTab', () => ({ FaqTab: () => <p>faq panel</p> }));
vi.mock('@/modules/employee/submodules/policies-discipline/components/disciplinary/DisciplinaryActionsTab', () => ({ DisciplinaryActionsTab: () => <p>disciplinary panel</p> }));

const open = (query = '') => render(<MemoryRouter initialEntries={[`/employee/policies-discipline${query}`]}><PoliciesDisciplinePage /></MemoryRouter>);
const tabs = () => screen.getAllByRole('tab').map((tab) => tab.textContent);

beforeEach(() => { state.granted = null; });

describe('Policies & Discipline page', () => {
  it('has exactly three tabs: Policies, FAQ and Disciplinary Actions', () => {
    open();
    expect(tabs()).toEqual(['Policies', 'FAQ', 'Disciplinary Actions']);
    expect(screen.getByText('policies panel')).toBeInTheDocument();
  });

  it('opens the tab in the address; an old link to the removed Penalty tab opens the first one', () => {
    const { unmount } = open('?tab=disciplinary-actions');
    expect(screen.getByText('disciplinary panel')).toBeInTheDocument();
    unmount();
    open('?tab=penalty');
    expect(screen.getByText('policies panel')).toBeInTheDocument();
  });

  it('shows only the tabs the viewer may open', () => {
    state.granted = ['employee.faq.view'];
    open();
    expect(tabs()).toEqual(['FAQ']);
    expect(screen.getByText('faq panel')).toBeInTheDocument();
  });
});
