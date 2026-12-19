import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractFormDialog } from '@/modules/payroll/submodules/contracts/components/ContractFormDialog';

const state = vi.hoisted(() => ({ query: { data: undefined as unknown, isPending: false, isError: false, isPlaceholderData: false, error: null } }));
vi.mock('@/hooks/queries/payroll/useContracts', () => ({ useContract: () => state.query }));
// The form is not what is tested here: it only reports which contract it was given.
vi.mock('@/modules/payroll/submodules/contracts/components/ContractForm', () => ({
  ContractForm: ({ detail }: { detail?: { contract_name: string } }) => <p data-testid="form">{detail ? `Editing ${detail.contract_name}` : 'New contract'}</p>,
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
});
