import path from 'node:path';
import { AppError } from '../../utils/AppError.js';
import { removeUpload, discardUpload } from '../../utils/removeUpload.js';
import { employeeRepository } from '../../repositories/employee/employee.employees.repository.js';
import { employeeProfileRepository as repo } from '../../repositories/employee/employee.profile.repository.js';
import type { Actor, FieldChange } from '../../types/employee/employee.profile.types.js';
import type { HistoryQuery } from '../../validators/employee/employee.profile.validator.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** History sections hidden with their field group. */
const MODEL_GROUP: Record<string, 'personal' | 'sensitive'> = { 'Personal Information': 'personal', 'Bank Information': 'sensitive' };

type Found = NonNullable<Awaited<ReturnType<typeof employeeRepository.findById>>>;
type Field = [label: string, get: (found: Found, tags: Map<number, string>) => unknown];

/** Fields tracked in History, per section (labels as shown on the profile). */
const TRACKED: [model: string, fields: Field[]][] = [
  ['Personal Information', [
    ['Badge ID', (found) => found.employee.badge_id], ['First name', (found) => found.employee.first_name], ['Last name', (found) => found.employee.last_name],
    ['Email', (found) => found.employee.email], ['Phone', (found) => found.employee.phone], ['Gender', (found) => found.employee.gender], ['Date of birth', (found) => found.employee.dob],
    ['Qualification', (found) => found.employee.qualification], ['Experience', (found) => found.employee.experience], ['Marital status', (found) => found.employee.marital_status],
    ['Children', (found) => found.employee.children], ['Address', (found) => found.employee.address], ['Country', (found) => found.employee.country], ['State', (found) => found.employee.state],
    ['City', (found) => found.employee.city], ['Zip', (found) => found.employee.zip], ['Emergency contact', (found) => found.employee.emergency_contact],
    ['Emergency contact name', (found) => found.employee.emergency_contact_name], ['Emergency contact relation', (found) => found.employee.emergency_contact_relation],
  ]],
  ['Work Information', [
    ['Department', (found) => found.summary.department], ['Job position', (found) => found.summary.job_position], ['Job role', (found) => found.summary.job_role],
    ['Shift', (found) => found.summary.shift], ['Work type', (found) => found.summary.work_type], ['Employee type', (found) => found.summary.employee_type],
    ['Reporting manager', (found) => found.summary.reporting_manager], ['Company', (found) => found.summary.company], ['Work location', (found) => found.work?.location],
    ['Work email', (found) => found.work?.email], ['Work phone', (found) => found.work?.mobile], ['Joining date', (found) => found.work?.date_joining],
    ['Tags', (found, tags) => found.tag_ids.map((id) => tags.get(id) ?? `#${id}`).sort().join(', ')],
  ]],
  ['Bank Information', [
    ['Bank name', (found) => found.bank?.bank_name], ['Account number', (found) => found.bank?.account_number], ['Branch', (found) => found.bank?.branch],
    ['Bank code #1', (found) => found.bank?.bank_code_1], ['Bank code #2', (found) => found.bank?.bank_code_2], ['Bank address', (found) => found.bank?.address],
    ['Bank country', (found) => found.bank?.country], ['Bank state', (found) => found.bank?.state], ['Bank city', (found) => found.bank?.city],
  ]],
];

const text = (value: unknown): string | null => (value === null || value === undefined || value === '' ? null : String(value));

/** Field-by-field differences between two loads of the same employee, grouped by section. */
export function diffEmployee(before: Found, after: Found, tags: Map<number, string> = new Map()): [string, FieldChange[]][] {
  return TRACKED.map(([model, fields]): [string, FieldChange[]] => [model, fields
    .map(([field, get]) => ({ field, old: text(get(before, tags)), new: text(get(after, tags)) }))
    .filter((change) => change.old !== change.new)]).filter(([, changes]) => changes.length > 0);
}

/** 404 when the employee doesn't exist, 403 when the permission or its scope doesn't reach them. */
async function ensureEmployee(access: ResolvedAccess, id: number, key: string) {
  if (!(await employeeRepository.exists(id))) throw AppError.notFound('Employee not found');
  await accessService.requireReach(access, key, [id]);
}

/** For a write on someone's profile: they must also be in the viewer's care (nobody writes on their own profile, HR only on people below them). */
async function ensureCare(access: ResolvedAccess, id: number, key: string) {
  await ensureEmployee(access, id, key);
  await accessService.assertLooksAfter(access, [id], 'change your own profile', 'change the profile of');
}

/** Profile tabs: Notes, Documents, History. */
export const employeeProfileService = {
  /** Lists the employee's profile notes. */
  async notes(access: ResolvedAccess, id: number) {
    await ensureEmployee(access, id, PERMISSION_KEYS.note.view);
    return repo.listNotes(id);
  },
  /** Adds a note to the employee's profile. */
  async addNote(access: ResolvedAccess, id: number, description: string, actor: Actor) {
    await ensureCare(access, id, PERMISSION_KEYS.note.create);
    return repo.createNote(id, description, actor);
  },
  /** Deletes a profile note. */
  async removeNote(access: ResolvedAccess, id: number, noteId: number) {
    await ensureCare(access, id, PERMISSION_KEYS.note.delete);
    if (!(await repo.deleteNote(id, noteId))) throw AppError.notFound('Note not found');
    return { deleted: 1 };
  },

  /** Lists the employee's profile documents. */
  async documents(access: ResolvedAccess, id: number) {
    await ensureEmployee(access, id, PERMISSION_KEYS.document.view);
    return repo.listDocuments(id);
  },
  /** Attaches an uploaded file as a profile document; discards the upload if the permission check fails. */
  async addDocument(access: ResolvedAccess, id: number, title: string, file: Express.Multer.File, actor: Actor) {
    try {
      await ensureCare(access, id, PERMISSION_KEYS.document.create);
    } catch (err) {
      discardUpload(file);
      throw err;
    }
    return repo.createDocument({
      employee_id: id, title, file_url: `/uploads/employee-documents/${path.basename(file.path)}`,
      file_name: file.originalname.slice(0, 255), mime_type: file.mimetype, size_bytes: file.size,
    }, actor);
  },
  /** Deletes a profile document and its stored file. */
  async removeDocument(access: ResolvedAccess, id: number, docId: number) {
    await ensureCare(access, id, PERMISSION_KEYS.document.delete);
    const url = await repo.deleteDocument(id, docId);
    if (url === undefined) throw AppError.notFound('Document not found');
    removeUpload(url);
    return { deleted: 1 };
  },

  /** Change history; sections of hidden field groups are left out. */
  async history(access: ResolvedAccess, id: number, queryBuilder: HistoryQuery) {
    await ensureEmployee(access, id, PERMISSION_KEYS.employee.view);
    const fields = accessService.fieldAccess(access, id);
    const rows = await repo.listHistory(id, queryBuilder);
    return rows.filter((row) => !MODEL_GROUP[row.model] || fields[MODEL_GROUP[row.model]!] !== 'hidden');
  },
  /** Saves one History entry per changed section. */
  async record(id: number, before: Found, after: Found, actor: Actor) {
    const tags = await repo.tagNames([...new Set([...before.tag_ids, ...after.tag_ids])]);
    for (const [model, changes] of diffEmployee(before, after, tags)) await repo.addHistory(id, model, changes, actor);
  },
};
