import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractFormDialog } from '@/modules/payroll/submodules/contracts/components/ContractFormDialog';

const state = vi.hoisted(() => ({ query: { data: undefined as unknown, isPending: false, isError: false, isPlaceholderData: false, error: null } }));
vi.mock('@/hooks/queries/payroll/useContracts', () => ({ useContract: () => state.query }));
// The form is not what is tested here: it only reports which contract it was given.
vi.mock('@/modules/payroll/submodules/contracts/components/ContractForm', () => ({
  ContractForm: ({ detail, confirmStatusChange }: { detail?: { contract_name: string }; confirmStatusChange?: (message: string, to: string) => Promise<boolean> }) => (
    <div>
      <p data-testid="form">{detail ? `Editing ${detail.contract_name}` : 'New contract'}</p>
      <button type="button" onClick={() => void confirmStatusChange?.('Mark "Seven" as Terminated?', 'terminated').then((confirmed) => document.body.setAttribute('data-answer', String(confirmed)))}>Save status</button>
    </div>
  ),
}));

const lastOpened = { contract_name: 'Last contract opened' };

beforeEach(() => { state.query = { data: undefined, isPending: false, isError: false, isPlaceholderData: false, error: null }; });

describe('ContractFormDialog: which contract the form is given', () => {
  it('Create opens an empty form even while the query still holds the contract opened before', () => {
    state.query = { ...state.query, data: lastOpened, isPlaceholderData: true };
    render(<ContractFormDialog target="new" onClose={vi.fn()} />);
    expect(screen.getByTestId('form')).toHaveTextContent('New contract');
  });

  it('Edit waits for its own contract instead of showing the one opened before', () => {
    state.query = { ...state.query, data: lastOpened, isPlaceholderData: true };
    render(<ContractFormDialog target={7} onClose={vi.fn()} />);
    expect(screen.queryByTestId('form')).not.toBeInTheDocument();
  });

  it('Edit shows its own contract once it has loaded', () => {
    state.query = { ...state.query, data: { contract_name: 'Seven' } };
    render(<ContractFormDialog target={7} onClose={vi.fn()} />);
    expect(screen.getByTestId('form')).toHaveTextContent('Editing Seven');
  });

  it('an Expired or Terminated contract is not opened for editing: it says why and what to do', () => {
    state.query = { ...state.query, data: { contract_name: 'Seven', contract_status: 'terminated' } };
    render(<ContractFormDialog target={7} onClose={vi.fn()} />);
    expect(screen.queryByTestId('form')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Seven.*Terminated.*can’t be changed any more.*Create a new contract instead/);
  });

  it('a changed status is asked first, and Cancel leaves it unchanged', async () => {
    state.query = { ...state.query, data: { contract_name: 'Seven', contract_status: 'active' } };
    render(<ContractFormDialog target={7} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save status' }));
    expect(await screen.findByText('Mark "Seven" as Terminated?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await vi.waitFor(() => expect(document.body.getAttribute('data-answer')).toBe('false'));
  });

  it('confirming the question lets the save go on', async () => {
    state.query = { ...state.query, data: { contract_name: 'Seven', contract_status: 'active' } };
    render(<ContractFormDialog target={7} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save status' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, Terminated' }));
    await vi.waitFor(() => expect(document.body.getAttribute('data-answer')).toBe('true'));
  });
});
