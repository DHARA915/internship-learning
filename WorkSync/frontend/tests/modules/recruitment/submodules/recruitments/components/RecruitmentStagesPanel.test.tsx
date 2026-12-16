import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecruitmentStagesPanel } from '@/modules/recruitment/submodules/recruitments/components/RecruitmentStagesPanel';
import type { RecruitmentStage } from '@/modules/recruitment';

const state = vi.hoisted(() => ({
  stages: [] as RecruitmentStage[], removeStage: vi.fn(), reorderStages: vi.fn(), createStage: vi.fn(), updateStage: vi.fn(), stageUsage: undefined as unknown,
}));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitmentStages: () => ({ data: state.stages, isPending: false, isError: false, refetch: vi.fn() }),
  useRecruitmentMutations: () => ({
    removeStage: { mutate: state.removeStage, isPending: false }, reorderStages: { mutate: state.reorderStages, isPending: false },
    createStage: { mutate: state.createStage, isPending: false }, updateStage: { mutate: state.updateStage, isPending: false },
  }),
  useStageUsage: () => ({ data: state.stageUsage, isPending: false }),
  useStageManagerCandidates: () => ({ data: [] }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [{ id: 3, name: 'Daniel Nguyen' }, { id: 4, name: 'Priya Rao' }] }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

const STAGE: RecruitmentStage = { id: 1, recruitment_id: 9, name: 'Applied', stage_type: 'initial', sequence: 1, manager_ids: [], created_at: '' };
const CAN = { create: true, edit: true, delete: true };

beforeEach(() => {
  vi.clearAllMocks();
  state.stages = [STAGE];
  state.stageUsage = { record_label: 'Applied (Backend Engineer)', blocked: [{ key: 'candidates', label: 'Candidates', count: 0, items: [] }], related: [{ key: 'managers', label: 'Stage Managers', count: 0, items: [] }], blocked_hint: 'Move these candidates to another stage before deleting it.' };
});

describe('RecruitmentStagesPanel: deleting a stage', () => {
  it('deletes once every acknowledgement is ticked', async () => {
    render(<RecruitmentStagesPanel recruitmentId={9} can={CAN} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Applied' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Applied (Backend Engineer)');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(deleteButton);
    expect(state.removeStage).toHaveBeenCalledWith(1, expect.anything());
  });

  it('blocks deleting a stage that still has candidates in it', async () => {
    state.stageUsage = {
      record_label: 'Applied (Backend Engineer)',
      blocked: [{ key: 'candidates', label: 'Candidates', count: 1, items: [{ label: 'Nina Patel', sublabel: 'nina@example.com' }] }],
      related: [{ key: 'managers', label: 'Stage Managers', count: 0, items: [] }],
      blocked_hint: 'Move these candidates to another stage before deleting it.',
    };
    render(<RecruitmentStagesPanel recruitmentId={9} can={CAN} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Applied' }));
    expect(await screen.findByText('Move these candidates to another stage before deleting it.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(state.removeStage).not.toHaveBeenCalled();
  });

  it('hides the delete action without the edit permission', () => {
    render(<RecruitmentStagesPanel recruitmentId={9} can={{ create: false, edit: false, delete: false }} />);
    expect(screen.queryByRole('button', { name: 'Delete Applied' })).not.toBeInTheDocument();
  });
});

describe('RecruitmentStagesPanel: the list and viewing a stage', () => {
  it('shows Order, Stage Name and Type (no Managers column), the name before the type', () => {
    state.stages = [{ ...STAGE, manager_ids: [3] }];
    render(<RecruitmentStagesPanel recruitmentId={9} can={CAN} />);
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(expect.arrayContaining(['Order', 'Stage Name', 'Type']));
    expect(headers).not.toContain('Managers');
    expect(headers.indexOf('Stage Name')).toBeLessThan(headers.indexOf('Type'));
  });

  it('clicking a stage row opens it in view mode, with its managers by name; there is no eye icon', async () => {
    state.stages = [{ ...STAGE, manager_ids: [3, 4] }];
    render(<RecruitmentStagesPanel recruitmentId={9} can={CAN} />);
    expect(screen.queryByRole('button', { name: 'View Applied' })).not.toBeInTheDocument();
    const labels = screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')).filter((label) => /Applied/.test(label ?? ''));
    expect(labels).toEqual(['Edit Applied', 'Delete Applied']);
    await userEvent.click(screen.getByRole('cell', { name: 'Applied' }));
    const dialog = await screen.findByRole('dialog', { name: 'Applied' });
    expect(dialog).toHaveTextContent('Stage Name :Applied');
    expect(dialog).toHaveTextContent('Stage Managers :Daniel Nguyen, Priya Rao');
  });

  it('Edit inside the view opens the form', async () => {
    render(<RecruitmentStagesPanel recruitmentId={9} can={CAN} />);
    await userEvent.click(screen.getByRole('cell', { name: 'Applied' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(await screen.findByRole('dialog', { name: 'Update Stage' })).toBeInTheDocument();
  });

  it('a viewer without edit can still open a stage by clicking it, and has no Edit or Delete', async () => {
    render(<RecruitmentStagesPanel recruitmentId={9} can={{ create: false, edit: false, delete: false }} />);
    expect(screen.queryByRole('button', { name: 'Edit Applied' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('cell', { name: 'Applied' }));
    const dialog = await screen.findByRole('dialog', { name: 'Applied' });
    expect(dialog).toHaveTextContent('Stage Managers :None');
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });
});

