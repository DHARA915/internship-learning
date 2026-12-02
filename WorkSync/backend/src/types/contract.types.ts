import type { ContractInput } from '../validators/contract.validator.js';

export type ContractRow = ContractInput & {
  id: number;
  contract_document: string | null;
  employee_name: string;
  employee_badge_id: string | null;
  created_at: string;
  updated_at: string;
};

/** Salary block on the employee form ("Salary (from the contract)"). */
export interface ContractSummary {
  id: number;
  contract_name: string;
  contract_status: string;
  wage: number;
  monthly_ctc: number | null;
  hourly_wage: number | null;
}
