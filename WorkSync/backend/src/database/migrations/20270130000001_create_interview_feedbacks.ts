import type { Knex } from 'knex';

/**
 * Recruitment → Interviews: every member of the panel gives their own rating and feedback (one row per interview and panel member) instead of one
 * rating and one feedback for the whole interview. An interview that already had a single rating / feedback keeps it, as the feedback of the first panel member.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('interview_feedbacks', (table) => {
    table.increments('id').primary();
    table.integer('interview_id').notNullable().references('id').inTable('interviews').onDelete('CASCADE');
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.smallint('rating');
    table.text('feedback');
    table.timestamps(true, true);
    table.unique(['interview_id', 'employee_id']);
  });
  await knex.raw('alter table interview_feedbacks add constraint interview_feedbacks_rating_check check (rating is null or rating between 1 and 5)');
  await knex.raw(`
    insert into interview_feedbacks (interview_id, employee_id, rating, feedback)
    select i.id, (select min(ip.employee_id) from interview_panelists ip where ip.interview_id = i.id), i.rating, i.feedback
    from interviews i
    where (i.rating is not null or i.feedback is not null)
      and exists (select 1 from interview_panelists ip where ip.interview_id = i.id)
  `);
  await knex.raw('alter table interviews drop constraint if exists interviews_rating_check');
  await knex.schema.alterTable('interviews', (table) => { table.dropColumn('rating'); table.dropColumn('feedback'); });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('interviews', (table) => { table.smallint('rating'); table.text('feedback'); });
  await knex.raw('alter table interviews add constraint interviews_rating_check check (rating is null or rating between 1 and 5)');
  await knex.raw(`
    update interviews i set rating = f.rating, feedback = f.feedback
    from (select distinct on (interview_id) interview_id, rating, feedback from interview_feedbacks order by interview_id, employee_id) f
    where f.interview_id = i.id
  `);
  await knex.schema.dropTableIfExists('interview_feedbacks');
}
