import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { StageFormDialog } from '@/modules/recruitment/submodules/recruitments/components/StageFormDialog';
import type { RecruitmentStage } from '@/modules/recruitment';

const state = vi.hoisted(() => ({
  createStage: vi.fn(), updateStage: vi.fn(), createTemplate: vi.fn(),
  candidates: [{ id: 5, name: 'Daniel Nguyen', badge_id: null, photo_url: null, department_id: null }],
  templates: [{ id: 1, name: 'Technical Interview', stage_type: 'interview' as const, sequence: 3, created_at: '' }],
}));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitmentMutations: () => ({ createStage: { mutate: state.createStage, isPending: false }, updateStage: { mutate: state.updateStage, isPending: false } }),
  useStageManagerCandidates: () => ({ data: state.candidates }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitmentLists', () => ({
  useRecruitmentList: () => ({ data: state.templates }),
  useRecruitmentListMutations: () => ({ create: { mutateAsync: state.createTemplate, isPending: false }, update: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { departments: [], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };
const onClose = vi.fn();
const STAGE: RecruitmentStage = { id: 1, recruitment_id: 2, name: 'Applied', stage_type: 'initial', sequence: 1, manager_ids: [], created_at: '' }; // sequence is set by dragging, not this form

beforeEach(() => vi.clearAllMocks());

describe('Add stage', () => {
  it('only offers Stage Managers who already have Recruitment Pipeline access', async () => {
    render(<StageFormDialog target={{ mode: 'create', recruitmentId: 2 }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Stage Managers/ }));
    expect(await screen.findByRole('option', { name: 'Daniel Nguyen' })).toBeInTheDocument();
  });

  it('picking a stage template fills the name and type, which stay editable', async () => {
    render(<StageFormDialog target={{ mode: 'create', recruitmentId: 2 }} onClose={onClose} />);
    await pick(/Use A Stage Template/, 'Technical Interview');
    expect(screen.getByLabelText(/Stage Name/)).toHaveValue('Technical Interview');
    await userEvent.clear(screen.getByLabelText(/Stage Name/));
    await userEvent.type(screen.getByLabelText(/Stage Name/), 'Technical Interview — Round 2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.createStage).toHaveBeenCalledWith({
      id: 2, body: { name: 'Technical Interview — Round 2', stage_type: 'interview', manager_ids: [] },
    }, expect.anything());
  });

  it('"Create stage template" opens the Stage Templates form', async () => {
    render(<StageFormDialog target={{ mode: 'create', recruitmentId: 2 }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Use A Stage Template/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Create stage template/ }));
    expect(await screen.findByText('Create Stage Template')).toBeInTheDocument();
  });

  it('shows what is missing under each field and sends nothing', async () => {
    render(<StageFormDialog target={{ mode: 'create', recruitmentId: 2 }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the stage name')).toBeInTheDocument();
    expect(screen.getByText('Choose a stage type')).toBeInTheDocument();
    expect(state.createStage).not.toHaveBeenCalled();
  });

  it('sends the exact payload (it is always added last; drag it to reorder)', async () => {
    render(<StageFormDialog target={{ mode: 'create', recruitmentId: 2 }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Stage Name/), '  Technical Interview ');
    await pick(/Stage Type/, 'Interview');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.createStage).toHaveBeenCalledWith({
      id: 2, body: { name: 'Technical Interview', stage_type: 'interview', manager_ids: [] },
    }, expect.anything());
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.createStage.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 422, { name: 'This recruitment already has a stage named "Technical Interview".' })));
    render(<StageFormDialog target={{ mode: 'create', recruitmentId: 2 }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Stage Name/), 'Technical Interview');
    await pick(/Stage Type/, 'Interview');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already has a stage named/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Edit stage', () => {
  it('opens filled in and sends the full payload', async () => {
    render(<StageFormDialog target={{ mode: 'edit', stage: STAGE }} onClose={onClose} />);
    expect(screen.getByLabelText(/Stage Name/)).toHaveValue('Applied');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.updateStage).toHaveBeenCalledWith({
      stageId: 1, body: { name: 'Applied', stage_type: 'initial', manager_ids: [] },
    }, expect.anything());
  });
});
