import { describe, expect, it } from 'vitest';
import { toContractFormValues, toContractPayload } from '@/modules/payroll/submodules/contracts/services/contract.service';
import { emptyContractForm } from '@/modules/payroll/submodules/contracts/schemas/contract.schema';
import type { Contract } from '@/modules/payroll/submodules/contracts/types/contract.types';

describe('contract form <-> API: the salary structure', () => {
  it('sends the chosen structure as a number, and an empty choice as null', () => {
    expect(toContractPayload({ ...emptyContractForm(), employee_id: '3', annual_basic: '156000', salary_structure_id: '2' })).toMatchObject({ salary_structure_id: 2 });
    expect(toContractPayload({ ...emptyContractForm(), employee_id: '3', annual_basic: '156000', salary_structure_id: '' })).toMatchObject({ salary_structure_id: null });
  });

  it('opens an existing contract with its structure id as text, and empty when it has none', () => {
    const contract = { ...emptyContractForm(), salary_structure_id: 2, salary_structure: 'Standard Employee', employee_id: 3, annual_basic: 156000 } as unknown as Contract;
    expect(toContractFormValues(contract).salary_structure_id).toBe('2');
    expect(toContractFormValues({ ...contract, salary_structure_id: null, salary_structure: null }).salary_structure_id).toBe('');
  });
});
