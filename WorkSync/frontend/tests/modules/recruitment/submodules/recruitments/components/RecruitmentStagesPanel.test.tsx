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
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [] }));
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
