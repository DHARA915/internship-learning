import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { removeUpload } from '../../utils/removeUpload.js';
import { employeeRepository } from '../../repositories/employee/employee.employees.repository.js';
import { employeeProfileRepository as repo } from '../../repositories/employee/employee.profile.repository.js';
import type { Actor, FieldChange } from '../../types/employee/employee.profile.types.js';
import type { HistoryQuery } from '../../validators/employee/employee.profile.validator.js';
import { P } from '../../constants/permissions.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** History sections hidden with their field group. */
const MODEL_GROUP: Record<string, 'personal' | 'sensitive'> = { 'Personal Information': 'personal', 'Bank Information': 'sensitive' };

type Found = NonNullable<Awaited<ReturnType<typeof employeeRepository.findById>>>;
type Field = [label: string, get: (f: Found, tags: Map<number, string>) => unknown];

/** Fields tracked in History, per section (labels as shown on the profile). */
const TRACKED: [model: string, fields: Field[]][] = [
  ['Personal Information', [
    ['Badge ID', (f) => f.employee.badge_id], ['First name', (f) => f.employee.first_name], ['Last name', (f) => f.employee.last_name],
    ['Email', (f) => f.employee.email], ['Phone', (f) => f.employee.phone], ['Gender', (f) => f.employee.gender], ['Date of birth', (f) => f.employee.dob],
    ['Qualification', (f) => f.employee.qualification], ['Experience', (f) => f.employee.experience], ['Marital status', (f) => f.employee.marital_status],
    ['Children', (f) => f.employee.children], ['Address', (f) => f.employee.address], ['Country', (f) => f.employee.country], ['State', (f) => f.employee.state],
    ['City', (f) => f.employee.city], ['Zip', (f) => f.employee.zip], ['Emergency contact', (f) => f.employee.emergency_contact],
    ['Emergency contact name', (f) => f.employee.emergency_contact_name], ['Emergency contact relation', (f) => f.employee.emergency_contact_relation],
  ]],
  ['Work Information', [
    ['Department', (f) => f.summary.department], ['Job position', (f) => f.summary.job_position], ['Job role', (f) => f.summary.job_role],
    ['Shift', (f) => f.summary.shift], ['Work type', (f) => f.summary.work_type], ['Employee type', (f) => f.summary.employee_type],
    ['Reporting manager', (f) => f.summary.reporting_manager], ['Company', (f) => f.summary.company], ['Work location', (f) => f.work?.location],
    ['Work email', (f) => f.work?.email], ['Work phone', (f) => f.work?.mobile], ['Joining date', (f) => f.work?.date_joining],
    ['Contract end date', (f) => f.work?.contract_end_date], ['Tags', (f, tags) => f.tag_ids.map((id) => tags.get(id) ?? `#${id}`).sort().join(', ')],
  ]],
  ['Bank Information', [
    ['Bank name', (f) => f.bank?.bank_name], ['Account number', (f) => f.bank?.account_number], ['Branch', (f) => f.bank?.branch],
    ['Bank code #1', (f) => f.bank?.bank_code_1], ['Bank code #2', (f) => f.bank?.bank_code_2], ['Bank address', (f) => f.bank?.address],
    ['Bank country', (f) => f.bank?.country], ['Bank state', (f) => f.bank?.state], ['Bank city', (f) => f.bank?.city],
  ]],
];

const text = (v: unknown): string | null => (v === null || v === undefined || v === '' ? null : String(v));

/** Field-by-field differences between two loads of the same employee, grouped by section. */
export function diffEmployee(before: Found, after: Found, tags: Map<number, string> = new Map()): [string, FieldChange[]][] {
  return TRACKED.map(([model, fields]): [string, FieldChange[]] => [model, fields
    .map(([field, get]) => ({ field, old: text(get(before, tags)), new: text(get(after, tags)) }))
    .filter((c) => c.old !== c.new)]).filter(([, changes]) => changes.length > 0);
}

/** 404 when the employee doesn't exist, 403 when the permission or its scope doesn't reach them. */
async function ensureEmployee(access: ResolvedAccess, id: number, key: string) {
  if (!(await employeeRepository.exists(id))) throw AppError.notFound('Employee not found');
  await accessService.requireReach(access, key, [id]);
}

/** Profile tabs: Notes, Documents, History. */
export const employeeProfileService = {
  async notes(access: ResolvedAccess, id: number) {
    await ensureEmployee(access, id, P.note.view);
    return repo.listNotes(id);
  },
  async addNote(access: ResolvedAccess, id: number, description: string, by: Actor) {
    await ensureEmployee(access, id, P.note.create);
    return repo.createNote(id, description, by);
  },
  async removeNote(access: ResolvedAccess, id: number, noteId: number) {
    await ensureEmployee(access, id, P.note.delete);
    if (!(await repo.deleteNote(id, noteId))) throw AppError.notFound('Note not found');
    return { deleted: 1 };
  },

  async documents(access: ResolvedAccess, id: number) {
    await ensureEmployee(access, id, P.document.view);
    return repo.listDocuments(id);
  },
  async addDocument(access: ResolvedAccess, id: number, title: string, file: Express.Multer.File, by: Actor) {
    try {
      await ensureEmployee(access, id, P.document.create);
    } catch (err) {
      fs.rm(file.path, { force: true }, () => {});
      throw err;
    }
    return repo.createDocument({
      employee_id: id, title, file_url: `/uploads/employee-documents/${path.basename(file.path)}`,
      file_name: file.originalname.slice(0, 255), mime_type: file.mimetype, size_bytes: file.size,
    }, by);
  },
  async removeDocument(access: ResolvedAccess, id: number, docId: number) {
    await ensureEmployee(access, id, P.document.delete);
    const url = await repo.deleteDocument(id, docId);
    if (url === undefined) throw AppError.notFound('Document not found');
    removeUpload(url);
    return { deleted: 1 };
  },

  /** Change history; sections of hidden field groups are left out. */
  async history(access: ResolvedAccess, id: number, q: HistoryQuery) {
    await ensureEmployee(access, id, P.employee.view);
    const fields = accessService.fieldAccess(access, id);
    const rows = await repo.listHistory(id, q);
    return rows.filter((r) => !MODEL_GROUP[r.model] || fields[MODEL_GROUP[r.model]!] !== 'hidden');
  },
  /** Saves one History entry per changed section. */
  async record(id: number, before: Found, after: Found, by: Actor) {
    const tags = await repo.tagNames([...new Set([...before.tag_ids, ...after.tag_ids])]);
    for (const [model, changes] of diffEmployee(before, after, tags)) await repo.addHistory(id, model, changes, by);
  },
};
