import type { Knex } from 'knex';

/**
 * Employee → Requests → Document Requests (Horilla): HR asks employees for a document (one request, many employees);
 * each employee uploads a file, HR approves or rejects it. An approved file is also listed in the employee's profile
 * (Documents tab) through `employee_documents.document_request_item_id`.
 * `version` grows on every change, so two people editing the same record can't silently overwrite each other.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('document_requests', (t) => {
    t.increments('id').primary();
    t.string('title', 150).notNullable();
    t.string('format', 10).notNullable().defaultTo('any');
    t.integer('max_size_mb');
    t.string('description', 255);
    t.integer('version').notNullable().defaultTo(1);
    t.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    t.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamps(true, true);
  });
  await knex.raw(`
    alter table document_requests add constraint document_requests_title_not_blank check (length(trim(title)) > 0);
    alter table document_requests add constraint document_requests_format_valid check (format in ('any', 'pdf', 'txt', 'docx', 'xlsx', 'jpg', 'png'));
    alter table document_requests add constraint document_requests_max_size check (max_size_mb is null or max_size_mb between 1 and 10);
  `);

  await knex.schema.createTable('document_request_items', (t) => {
    t.increments('id').primary();
    t.integer('document_request_id').notNullable().references('id').inTable('document_requests').onDelete('CASCADE');
    t.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE').index();
    t.string('status', 10).notNullable().defaultTo('requested').index();
    t.string('file_url', 255);
    t.string('file_name', 255);
    t.string('mime_type', 100);
    t.integer('size_bytes');
    t.date('issue_date');
    t.date('expiry_date');
    t.string('reject_reason', 255);
    t.integer('uploaded_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('uploaded_at', { useTz: true });
    t.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('decided_at', { useTz: true });
    t.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    t.integer('version').notNullable().defaultTo(1);
    t.timestamps(true, true);
    t.unique(['document_request_id', 'employee_id']);
  });
  await knex.raw(`
    alter table document_request_items add constraint document_request_items_status_valid check (status in ('requested', 'approved', 'rejected'));
    alter table document_request_items add constraint document_request_items_decided_has_file check (status = 'requested' or file_url is not null);
    alter table document_request_items add constraint document_request_items_rejected_has_reason check (status <> 'rejected' or length(trim(coalesce(reject_reason, ''))) > 0);
    alter table document_request_items add constraint document_request_items_expiry_after_issue check (expiry_date is null or issue_date is null or expiry_date >= issue_date);
  `);

  await knex.schema.alterTable('employee_documents', (t) => {
    t.integer('document_request_item_id').references('id').inTable('document_request_items').onDelete('SET NULL').unique();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_documents', (t) => { t.dropColumn('document_request_item_id'); });
  await knex.schema.dropTableIfExists('document_request_items');
  await knex.schema.dropTableIfExists('document_requests');
}
