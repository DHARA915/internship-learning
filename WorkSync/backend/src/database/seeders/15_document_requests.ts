import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Knex } from 'knex';
import { DOCUMENT_REQUEST_DIR, EMPLOYEE_DOC_DIR } from '../../config/uploads.js';

type Status = 'none' | 'submitted' | 'approved' | 'rejected';
type Sample = { title: string; format: string; max_size_mb: number | null; description: string; employees: [who: string, status: Status][] };

/** `who`: a demo login's email, a badge id, or "report" (Daniel Nguyen's first direct report). */
const SAMPLES: Sample[] = [
  {
    title: 'Passport Copy', format: 'pdf', max_size_mb: 5, description: 'A scanned copy of the first and last page of your passport.',
    employees: [['hannah.kim@example.com', 'none'], ['report', 'submitted'], ['EMP0014', 'approved'], ['EMP0006', 'none']],
  },
  {
    title: 'Address Proof', format: 'any', max_size_mb: null, description: 'A utility bill or rental agreement from the last 3 months.',
    employees: [['hannah.kim@example.com', 'submitted'], ['daniel.nguyen@example.com', 'approved'], ['EMP0006', 'rejected']],
  },
  {
    title: 'Educational Certificates', format: 'pdf', max_size_mb: 10, description: 'Highest degree certificate.',
    employees: [['daniel.nguyen@example.com', 'none'], ['report', 'none']],
  },
];

/** A tiny valid PDF, so the sample documents open. */
const pdf = (text: string) => `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 120]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${text.length + 33}>>stream
BT /F1 14 Tf 20 60 Td (${text}) Tj ET
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R>>
%%EOF
`;

/** Document requests in every state (no document, submitted, approved — also in the profile — and rejected). */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('document_requests').first('id')) return;
  const admin = await knex('users').orderBy('id').first('id', 'full_name');
  const base = () => knex('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true)
    .first<{ id: number; name: string; user_id: number | null }>('e.id', knex.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as name"),
      knex.raw('(select u.id from users u where u.employee_id = e.id limit 1) as user_id'));
  const daniel = await base().where('e.email', 'daniel.nguyen@example.com');
  const find = (key: string) => {
    if (key === 'report') return daniel ? base().where('w.reporting_manager_id', daniel.id).orderBy('e.id') : undefined;
    return key.includes('@') ? base().where('e.email', key) : base().where('e.badge_id', key);
  };
  fs.mkdirSync(DOCUMENT_REQUEST_DIR, { recursive: true });
  fs.mkdirSync(EMPLOYEE_DOC_DIR, { recursive: true });
  for (const sample of SAMPLES) {
    const [{ id }] = await knex('document_requests').insert({
      title: sample.title, format: sample.format, max_size_mb: sample.max_size_mb, description: sample.description, created_by: admin?.id ?? null, updated_by: admin?.id ?? null,
    }).returning('id');
    for (const [who, status] of sample.employees) {
      const emp = await find(who);
      if (!emp) continue;
      const row: Record<string, unknown> = { document_request_id: id, employee_id: emp.id, status: status === 'approved' || status === 'rejected' ? status : 'requested' };
      if (status !== 'none') {
        const content = pdf(`${sample.title} - ${emp.name}`);
        const name = `${crypto.randomUUID()}.pdf`;
        fs.writeFileSync(path.join(DOCUMENT_REQUEST_DIR, name), content);
        Object.assign(row, {
          file_url: `/uploads/document-requests/${name}`, file_name: `${sample.title.toLowerCase().replace(/\s+/g, '-')}.pdf`, mime_type: 'application/pdf',
          size_bytes: Buffer.byteLength(content), uploaded_by: emp.user_id, uploaded_at: knex.fn.now(), updated_by: emp.user_id,
        });
      }
      if (status === 'approved' || status === 'rejected') Object.assign(row, { decided_by: admin?.id ?? null, decided_at: knex.fn.now() });
      if (status === 'rejected') row.reject_reason = 'The document is not readable. Please upload a clearer copy.';
      const [{ id: itemId }] = await knex('document_request_items').insert(row).returning('id');
      if (status === 'approved') {
        const copy = `${crypto.randomUUID()}.pdf`;
        fs.copyFileSync(path.join(DOCUMENT_REQUEST_DIR, String(row.file_url).split('/').pop()!), path.join(EMPLOYEE_DOC_DIR, copy));
        await knex('employee_documents').insert({
          employee_id: emp.id, title: sample.title, file_url: `/uploads/employee-documents/${copy}`, file_name: row.file_name, mime_type: 'application/pdf',
          size_bytes: row.size_bytes, uploaded_by: emp.user_id, uploaded_by_name: emp.name, document_request_item_id: itemId,
        });
      }
    }
  }
}
