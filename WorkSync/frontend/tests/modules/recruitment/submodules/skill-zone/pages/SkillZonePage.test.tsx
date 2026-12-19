import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SkillZonePage from '@/modules/recruitment/submodules/skill-zone/pages/SkillZonePage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, create: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitmentLists', () => ({
  useRecruitmentList: () => ({ data: [{ id: 1, name: 'Designers', description: 'UI and UX', is_active: true, created_at: '2027-01-05T09:00:00Z' }], isPending: false, isError: false, refetch: vi.fn() }),
  useRecruitmentListMutations: () => ({
    create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: vi.fn(), mutate: state.update, isPending: false }, remove: { mutateAsync: state.remove, isPending: false },
  }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

beforeEach(() => {
  vi.clearAllMocks();
  state.create.mockResolvedValue({ id: 2, name: 'Writers' });
});

describe('Recruitment → Skill Zone', () => {
  it('lists the zones with their description', () => {
    state.grants = { 'recruitment.skill_zone.view': 'all' };
    render(<SkillZonePage />);
    expect(screen.getByText('Designers')).toBeInTheDocument();
    expect(screen.getByText('UI and UX')).toBeInTheDocument();
  });

  it('an HR executive creates and edits but cannot delete', () => {
    state.grants = { 'recruitment.skill_zone.view': 'all', 'recruitment.skill_zone.create': 'all', 'recruitment.skill_zone.edit': 'all' };
    render(<SkillZonePage />);
    expect(screen.getByRole('button', { name: /Create/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Designers' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Designers' })).not.toBeInTheDocument();
  });

  it('Status is an Active switch for someone who may edit: one click makes the zone inactive and keeps its name and description', async () => {
    state.grants = { 'recruitment.skill_zone.view': 'all', 'recruitment.skill_zone.edit': 'all' };
    render(<SkillZonePage />);
    await userEvent.click(screen.getByRole('switch', { name: 'Make inactive Designers' }));
    expect(state.update).toHaveBeenCalledWith({ id: 1, body: { name: 'Designers', is_active: false, description: 'UI and UX' } }, expect.anything());
  });

  it('a viewer sees the Status as a badge, with no switch', () => {
    state.grants = { 'recruitment.skill_zone.view': 'all' };
    render(<SkillZonePage />);
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('Create saves the name and the description, an empty description as null', async () => {
    state.grants = { 'recruitment.skill_zone.view': 'all', 'recruitment.skill_zone.create': 'all' };
    render(<SkillZonePage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    await userEvent.type(screen.getByLabelText(/Name/), 'Writers');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Writers', description: null, is_active: true });
  });

  it('Delete (HR manager) asks first', async () => {
    state.grants = { 'recruitment.skill_zone.view': 'all', 'recruitment.skill_zone.delete': 'all' };
    render(<SkillZonePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Designers' }));
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1);
  });
});
