import { lookupRepository } from '../../repositories/employee/employee.lookup.repository.js';
import { PERMISSIONS, PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { LOOKUP_TYPES, type CreateLookupInput, type LookupType } from '../../validators/employee/employee.lookup.validator.js';

const PARENT_TABLE: Record<string, [string, string]> = {
  department_id: ['departments', 'Department'],
  job_position_id: ['job_positions', 'Job Position'],
};

/** Pages where the viewer does something TO another person (assign leave, give a rotation, add a day): the list leaves out people the viewer stands level with or below. */
const ACTS_ON_PEOPLE = new Set<string>([
  PERMISSION_KEYS.assignedLeave.create, PERMISSION_KEYS.assignedLeave.edit, PERMISSION_KEYS.rotatingShift.create, PERMISSION_KEYS.rotatingWorkType.create,
  PERMISSION_KEYS.attendance.create, PERMISSION_KEYS.payslip.create, PERMISSION_KEYS.contract.create, PERMISSION_KEYS.contract.edit, PERMISSION_KEYS.documentRequest.create,
]);

const KNOWN_PERMISSIONS = new Set(PERMISSIONS.map((permission) => permission.key));

/** Shared lookup data for employee forms and filters: picker lists (people in scope) and "Create New …" dropdown values. */
export const lookupService = {
  /** Department / job position / job role lists for the Employees forms and filters. */
  employeeLookups: () => lookupRepository.employeeLookups(),

  /**
   * Who a page's filters may offer: the employees (and the reporting managers among them) inside the viewer's scope for that page's
   * permission. An employee sees only themselves and their manager, a manager their team, HR everyone. 403 when the viewer does not hold the permission.
   */
  async people(access: ResolvedAccess, permission: string) {
    if (!KNOWN_PERMISSIONS.has(permission)) throw AppError.badRequest('Unknown permission');
    const people = await lookupRepository.peopleInScope(accessService.require(access, permission));
    if (!ACTS_ON_PEOPLE.has(permission)) return people;
    const actable = await accessService.actableIds(access, people.employees.map((employee) => employee.id));
    // Nobody makes or changes their own contract, the Super Admin included.
    const own = permission === PERMISSION_KEYS.contract.create || permission === PERMISSION_KEYS.contract.edit ? access.employeeId : null;
    return { ...people, employees: people.employees.filter((employee) => actable.has(employee.id) && employee.id !== own) };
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
