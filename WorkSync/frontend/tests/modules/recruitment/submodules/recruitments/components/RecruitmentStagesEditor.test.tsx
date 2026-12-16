import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { useState, type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecruitmentStagesEditor } from '@/modules/recruitment/submodules/recruitments/components/RecruitmentStagesEditor';
import type { StageDraftValues } from '@/modules/recruitment/submodules/recruitments/schemas/recruitment.schema';

const state = vi.hoisted(() => ({ usage: undefined as unknown, createStage: vi.fn(), updateStage: vi.fn() }));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useStageUsage: () => ({ data: state.usage, isPending: false }),
  useStageManagerCandidates: () => ({ data: [] }),
  useRecruitmentMutations: () => ({ createStage: { mutate: state.createStage, isPending: false }, updateStage: { mutate: state.updateStage, isPending: false } }),
}));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const APPLIED: StageDraftValues = { uid: 1, id: 11, name: 'Applied', stage_type: 'initial', manager_ids: [] };
const DRAFT: StageDraftValues = { uid: 2, name: 'Phone Screen', stage_type: 'test', manager_ids: [] };

/** The editor is controlled by the recruitment form; this holds the list the way the form does and reports each change. */
function Harness({ initial, onChange }: { initial: StageDraftValues[]; onChange: (stages: StageDraftValues[]) => void }) {
  const [stages, setStages] = useState(initial);
  return <RecruitmentStagesEditor value={stages} onChange={(next) => { setStages(next); onChange(next); }} />;
}

beforeEach(() => {
  vi.clearAllMocks();
  state.usage = { record_label: 'Applied', blocked: [{ key: 'candidates', label: 'Candidates', count: 0, items: [] }], related: [{ key: 'managers', label: 'Stage Managers', count: 0, items: [] }] };
});

describe('RecruitmentStagesEditor', () => {
  it('lists the stages in order with Order, Stage Name and Type', () => {
    render(<Harness initial={[APPLIED, DRAFT]} onChange={vi.fn()} />);
    expect(screen.getByText('Pipeline Stages (2)')).toBeInTheDocument();
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('1Applied');
    expect(rows[1]).toHaveTextContent('2Phone Screen');
  });

  it('adds a stage in the form without calling the server: it is saved with the recruitment', async () => {
    const onChange = vi.fn();
    render(<Harness initial={[APPLIED]} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Add Stage/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Stage' });
    await userEvent.type(within(dialog).getByLabelText(/Stage Name/), 'Technical Interview');
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Stage Type/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Interview' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(onChange).toHaveBeenCalledWith([APPLIED, expect.objectContaining({ name: 'Technical Interview', stage_type: 'interview', manager_ids: [] })]);
    expect(state.createStage).not.toHaveBeenCalled();
    expect(screen.getByText('Pipeline Stages (2)')).toBeInTheDocument();
  });

  it('edits a stage in place, keeping its saved id', async () => {
    const onChange = vi.fn();
    render(<Harness initial={[APPLIED]} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Applied' }));
    const dialog = await screen.findByRole('dialog', { name: 'Update Stage' });
    await userEvent.clear(within(dialog).getByLabelText(/Stage Name/));
    await userEvent.type(within(dialog).getByLabelText(/Stage Name/), 'New');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ id: 11, uid: 1, name: 'New', stage_type: 'initial' })]);
    expect(state.updateStage).not.toHaveBeenCalled();
  });

  it('removes a stage that is not saved yet after one confirmation', async () => {
    const onChange = vi.fn();
    render(<Harness initial={[APPLIED, DRAFT]} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Phone Screen' }));
    expect(await screen.findByText('Remove the stage "Phone Screen" from this pipeline?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onChange).toHaveBeenCalledWith([APPLIED]);
  });

  it('removing a saved stage shows what it affects, and is blocked while candidates are in it', async () => {
    state.usage = {
      record_label: 'Applied', blocked: [{ key: 'candidates', label: 'Candidates', count: 1, items: [{ label: 'Nina Patel', sublabel: 'nina@example.com' }] }],
      related: [{ key: 'managers', label: 'Stage Managers', count: 0, items: [] }], blocked_hint: 'Move these candidates to another stage before deleting it.',
    };
    const onChange = vi.fn();
    render(<Harness initial={[APPLIED, DRAFT]} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Applied' }));
    expect(await screen.findByText('Move these candidates to another stage before deleting it.')).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows why the pipeline cannot be saved under the list', () => {
    render(<RecruitmentStagesEditor value={[]} onChange={vi.fn()} error="Add an Initial stage: every new candidate starts in it." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Add an Initial stage');
  });
});
