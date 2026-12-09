import { lookupRepository } from '../../repositories/employee/employee.lookup.repository.js';
import { PERMISSIONS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { LOOKUP_TYPES, type CreateLookupInput, type LookupType } from '../../validators/employee/employee.lookup.validator.js';

const PARENT_TABLE: Record<string, [string, string]> = {
  department_id: ['departments', 'Department'],
  job_position_id: ['job_positions', 'Job Position'],
};

const KNOWN_PERMISSIONS = new Set(PERMISSIONS.map((permission) => permission.key));

export const lookupService = {
  employeeLookups: () => lookupRepository.employeeLookups(),

  /**
   * Who a page's filters may offer: the employees (and the reporting managers among them) inside the viewer's scope for that page's
   * permission. An employee sees only themselves and their manager, a manager their team, HR everyone. 403 when the viewer does not hold the permission.
   */
  async people(access: ResolvedAccess, permission: string) {
    if (!KNOWN_PERMISSIONS.has(permission)) throw AppError.badRequest('Unknown permission');
    return lookupRepository.peopleInScope(accessService.require(access, permission));
  },

  /** Creates a lookup value ("Create New …" in dropdowns). Job positions need a department, job roles a job position. */
  async create(type: string, input: CreateLookupInput) {
    const def = LOOKUP_TYPES[type as LookupType];
    if (!def) throw AppError.notFound('Unknown list');
    const row: Record<string, unknown> = { name: input.name };
    if ('parent' in def) {
      const [parentTable, parentLabel] = PARENT_TABLE[def.parent]!;
      if (!input.parent_id) throw AppError.unprocessable(`${parentLabel} is required`, { parent_id: `${parentLabel} is required` });
      if (!(await lookupRepository.existsIn(parentTable, input.parent_id))) {
        throw AppError.unprocessable(`${parentLabel} not found`, { parent_id: `${parentLabel} not found` });
      }
      row[def.parent] = input.parent_id;
    }
    try {
      return await lookupRepository.create(def.table, row);
    } catch (err) {
      if ((err as { code?: string }).code === '23505') {
        throw AppError.conflict(`${def.label} already exists`, { name: `This ${def.label.toLowerCase()} already exists` });
      }
      throw err;
    }
  },
};
