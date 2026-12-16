import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecruitmentStagesPanel } from '@/modules/recruitment/submodules/recruitments/components/RecruitmentStagesPanel';
import type { RecruitmentStage } from '@/modules/recruitment';

const state = vi.hoisted(() => ({ stages: [] as RecruitmentStage[] }));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitmentStages: () => ({ data: state.stages, isPending: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [{ id: 3, name: 'Daniel Nguyen' }, { id: 4, name: 'Priya Rao' }] }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const STAGE: RecruitmentStage = { id: 1, recruitment_id: 9, name: 'Applied', stage_type: 'initial', sequence: 1, manager_ids: [], created_at: '' };

beforeEach(() => { state.stages = [STAGE]; });

describe('RecruitmentStagesPanel (read-only: stages are managed in the recruitment form)', () => {
  it('shows Order, Stage Name and Type (no Managers column), the name before the type', () => {
    state.stages = [{ ...STAGE, manager_ids: [3] }];
    render(<RecruitmentStagesPanel recruitmentId={9} />);
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual(expect.arrayContaining(['Order', 'Stage Name', 'Type']));
    expect(headers).not.toContain('Managers');
    expect(headers.indexOf('Stage Name')).toBeLessThan(headers.indexOf('Type'));
  });

  it('has no Add Stage, Edit, Delete or drag handle: the stages are changed in Edit Recruitment', () => {
    render(<RecruitmentStagesPanel recruitmentId={9} />);
    expect(screen.queryByRole('button', { name: /Add Stage/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete) Applied/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Drag to reorder')).not.toBeInTheDocument();
  });

  it('clicking a stage row opens its details, with its managers by name', async () => {
    state.stages = [{ ...STAGE, manager_ids: [3, 4] }];
    render(<RecruitmentStagesPanel recruitmentId={9} />);
    await userEvent.click(screen.getByRole('cell', { name: 'Applied' }));
    const dialog = await screen.findByRole('dialog', { name: 'Applied' });
    expect(dialog).toHaveTextContent('Stage Name :Applied');
    expect(dialog).toHaveTextContent('Stage Managers :Daniel Nguyen, Priya Rao');
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('says so when the recruitment has no stages', () => {
    state.stages = [];
    render(<RecruitmentStagesPanel recruitmentId={9} />);
    expect(screen.getByText('This recruitment has no stages yet.')).toBeInTheDocument();
  });
});
