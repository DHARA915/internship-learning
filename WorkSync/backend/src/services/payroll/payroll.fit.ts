import { AppError } from '../../utils/AppError.js';
import { salaryStructureRepository as repo } from '../../repositories/payroll/payroll.salaryStructure.repository.js';
import { computeBreakup, type BreakupComponent } from './payroll.breakup.js';

/**
 * A structure (or a component inside it) must not be changed so that a Monthly contract that uses it can no longer be split: its basic, allowances and employer
 * contributions would take more than that contract's monthly CTC and its payslips would be refused. Returns the message naming the contracts, or null when all still fit.
 */
export async function contractsThatNoLongerFit(structure: { id: number; name: string; basic_percent: number | null }, components: BreakupComponent[]): Promise<string | null> {
  const contracts = await repo.monthlyContracts(structure.id);
  const broken = contracts.filter((contract) => computeBreakup({ monthlyCtc: contract.annual_ctc / 12, basicPercent: structure.basic_percent ?? 100, components }).problem !== null);
  if (!broken.length) return null;
  const names = broken.slice(0, 3).map((contract) => `"${contract.contract_name}"`).join(', ');
  return `With this change "${structure.name}" would take more than the monthly CTC of ${broken.length} ${broken.length === 1 ? 'contract' : 'contracts'} (${names}${broken.length > 3 ? ' …' : ''}), so their payslips could not be made. Raise those contracts' CTC or lower the amounts first.`;
}

export const unprocessable = (field: string, message: string) => AppError.unprocessable('Please correct the highlighted fields', { [field]: message });
