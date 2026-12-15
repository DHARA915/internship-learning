import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CandidateSkillZoneFormDialog } from '@/modules/recruitment/submodules/candidates/components/CandidateSkillZoneFormDialog';

const state = vi.hoisted(() => ({ add: vi.fn() }));
vi.mock('@/hooks/queries/recruitment/useCandidates', () => ({
  useCandidateSkillZoneMutations: () => ({ add: { mutateAsync: state.add, isPending: false } }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitmentLists', () => ({
  useRecruitmentList: () => ({ data: [{ id: 1, name: 'Java Developers', is_active: true, created_at: '' }, { id: 2, name: 'Designers', is_active: true, created_at: '' }] }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

beforeEach(() => { vi.clearAllMocks(); });

describe('CandidateSkillZoneFormDialog', () => {
  it('has no Reason field — only the skill zone to pick', () => {
    render(<CandidateSkillZoneFormDialog candidateId={1} open onClose={onClose} />);
    expect(screen.getByRole('combobox', { name: 'Skill Zone' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Reason/)).not.toBeInTheDocument();
  });

  it('shows what is missing and sends nothing', async () => {
    render(<CandidateSkillZoneFormDialog candidateId={1} open onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a skill zone')).toBeInTheDocument();
    expect(state.add).not.toHaveBeenCalled();
  });

  it('a valid Save sends the chosen skill zone and closes', async () => {
    render(<CandidateSkillZoneFormDialog candidateId={1} open onClose={onClose} />);
    await pick(/Skill Zone/, 'Java Developers');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.add).toHaveBeenCalledWith(1);
    expect(onClose).toHaveBeenCalled();
  });

  it('"Save And Add Another" keeps the dialog open so more can be added', async () => {
    render(<CandidateSkillZoneFormDialog candidateId={1} open onClose={onClose} />);
    await pick(/Skill Zone/, 'Designers');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.add).toHaveBeenCalledWith(2);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox', { name: 'Skill Zone' })).not.toHaveTextContent('Designers');
  });
});
