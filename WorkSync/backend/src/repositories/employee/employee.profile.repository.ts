import { db } from '../../config/database.js';
import type { Actor, EmployeeDocument, EmployeeNote, FieldChange, HistoryEntry } from '../../types/employee/employee.profile.types.js';
import type { HistoryQuery } from '../../validators/employee/employee.profile.validator.js';

const NOTE_COLS = ['id', 'employee_id', 'description', 'created_by_name', 'created_at'];
const DOC_COLS = ['id', 'employee_id', 'title', 'file_url', 'file_name', 'mime_type', 'size_bytes', 'uploaded_by_name', 'created_at'];

/** Notes, documents and change history of one employee. */
export const employeeProfileRepository = {
  listNotes(employeeId: number): Promise<EmployeeNote[]> {
    return db('employee_notes').where({ employee_id: employeeId }).orderBy([{ column: 'created_at', order: 'desc' }, { column: 'id', order: 'desc' }]).select(NOTE_COLS);
  },
  async createNote(employeeId: number, description: string, actor: Actor): Promise<EmployeeNote> {
    const [row] = await db('employee_notes').insert({ employee_id: employeeId, description, created_by: actor.id, created_by_name: actor.name }).returning(NOTE_COLS);
    return row as EmployeeNote;
  },
  deleteNote(employeeId: number, noteId: number): Promise<number> {
    return db('employee_notes').where({ id: noteId, employee_id: employeeId }).del();
  },

  listDocuments(employeeId: number): Promise<EmployeeDocument[]> {
    return db('employee_documents').where({ employee_id: employeeId }).orderBy([{ column: 'created_at', order: 'desc' }, { column: 'id', order: 'desc' }]).select(DOC_COLS);
  },
  async createDocument(row: Omit<EmployeeDocument, 'id' | 'created_at' | 'uploaded_by_name'>, actor: Actor): Promise<EmployeeDocument> {
    const [doc] = await db('employee_documents').insert({ ...row, uploaded_by: actor.id, uploaded_by_name: actor.name }).returning(DOC_COLS);
    return doc as EmployeeDocument;
  },
  /** Deletes one document; returns its file URL (or undefined when it does not exist). */
  async deleteDocument(employeeId: number, docId: number): Promise<string | undefined> {
    const [row] = await db('employee_documents').where({ id: docId, employee_id: employeeId }).del().returning(['file_url']);
    return (row as { file_url: string } | undefined)?.file_url;
  },

  /** Tag id → name, for readable History entries. */
  async tagNames(ids: number[]): Promise<Map<number, string>> {
    if (!ids.length) return new Map();
    const rows: { id: number; name: string }[] = await db('employee_tags').whereIn('id', ids).select('id', 'name');
    return new Map(rows.map((row) => [row.id, row.name]));
  },
  async addHistory(employeeId: number, model: string, changes: FieldChange[], actor: Actor): Promise<void> {
    await db('employee_history').insert({ employee_id: employeeId, model, changes: JSON.stringify(changes), changed_by: actor.id, changed_by_name: actor.name });
  },
  listHistory(employeeId: number, queryBuilder: HistoryQuery): Promise<HistoryEntry[]> {
    const query = db('employee_history').where({ employee_id: employeeId });
    if (queryBuilder.model) query.where('model', queryBuilder.model);
    if (queryBuilder.from) query.where('created_at', '>=', queryBuilder.from);
    if (queryBuilder.to) query.whereRaw("created_at < (?::date + interval '1 day')", [queryBuilder.to]);
    if (queryBuilder.search) {
      const like = `%${queryBuilder.search.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
      query.whereRaw('(changes::text ILIKE ? OR changed_by_name ILIKE ?)', [like, like]);
    }
    const order = queryBuilder.sort === 'oldest' ? 'asc' : 'desc';
    return query.orderBy([{ column: 'created_at', order }, { column: 'id', order }]).select('id', 'model', 'changes', 'changed_by_name', 'created_at');
  },
};
