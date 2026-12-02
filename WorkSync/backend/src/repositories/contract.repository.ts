import { db } from '../config/database.js';
import type { ContractInput } from '../validators/contract.validator.js';
import type { ContractRow, ContractSummary } from '../types/contract.types.js';

const MONEY = ['wage', 'hourly_wage', 'monthly_ctc', 'deduction_for_one_leave_amount'] as const;
/** pg returns numeric as string → numbers for the API. */
const toNumbers = <T extends Record<string, unknown>>(row: T): T => {
  const out: Record<string, unknown> = { ...row };
  for (const k of MONEY) if (k in out && out[k] !== null) out[k] = Number(out[k]);
  return out as T;
};

export const contractRepository = {
  async findById(id: number): Promise<ContractRow | undefined> {
    const row = await db('employee_contracts as c')
      .join('employees as e', 'e.id', 'c.employee_id')
      .select('c.*', db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as employee_name"), 'e.badge_id as employee_badge_id')
      .where('c.id', id).first();
    return row && toNumbers(row);
  },

  /** The contract whose salary shows on the employee form: the active one, otherwise the latest. */
  async currentForEmployee(employeeId: number): Promise<ContractSummary | null> {
    const row = await db('employee_contracts')
      .select('id', 'contract_name', 'contract_status', 'wage', 'monthly_ctc', 'hourly_wage')
      .where({ employee_id: employeeId })
      .orderByRaw("contract_status = 'active' desc, contract_start_date desc, id desc").first();
    return row ? toNumbers(row) : null;
  },

  async create(input: ContractInput): Promise<number> {
    const [row] = await db('employee_contracts').insert(input).returning('id');
    return row.id;
  },

  async update(id: number, input: ContractInput): Promise<boolean> {
    return (await db('employee_contracts').where({ id }).update({ ...input, updated_at: db.fn.now() })) > 0;
  },

  async remove(id: number): Promise<string | null | undefined> {
    const [row] = await db('employee_contracts').where({ id }).delete().returning('contract_document');
    return row ? row.contract_document : undefined;
  },

  /** undefined = no such contract; null = no document. */
  async getDocument(id: number): Promise<string | null | undefined> {
    const row = await db('employee_contracts').select('contract_document').where({ id }).first();
    return row ? row.contract_document : undefined;
  },

  async setDocument(id: number, url: string | null) {
    await db('employee_contracts').where({ id }).update({ contract_document: url, updated_at: db.fn.now() });
  },
};
