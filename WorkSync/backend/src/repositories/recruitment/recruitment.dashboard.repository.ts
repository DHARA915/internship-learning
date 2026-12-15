import { db } from '../../config/database.js';
import type { RecruitmentDashboard, StageType } from '../../types/recruitment/recruitment.types.js';

const DATE = (column: string, alias: string) => db.raw(`to_char(${column}, 'YYYY-MM-DD') as ${alias}`);

/** Recruitment → Dashboard: the numbers behind the cards, funnel and lists. Company-wide; nothing here is scoped to an employee. */
export const recruitmentDashboardRepository = {
  async openJobCounts(): Promise<RecruitmentDashboard['open_jobs']> {
    const rows = await db('open_jobs').groupBy('status').select('status', db.raw('count(id)::int as count'));
    const count = (status: string) => Number(rows.find((row) => row.status === status)?.count ?? 0);
    const [published] = await db('open_jobs').where('is_published', true).count<{ count: string }[]>('id as count');
    return { open: count('open'), draft: count('draft'), closed: count('closed'), published: Number(published?.count ?? 0) };
  },

  async applicationCounts(monthStart: string): Promise<RecruitmentDashboard['applications']> {
    const [total] = await db('candidates').count<{ count: string }[]>('id as count');
    const [thisMonth] = await db('candidates').where('created_at', '>=', monthStart).count<{ count: string }[]>('id as count');
    return { total: Number(total?.count ?? 0), this_month: Number(thisMonth?.count ?? 0) };
  },

  async hireCounts(monthStart: string): Promise<RecruitmentDashboard['hires']> {
    const [total] = await db('candidates').where('status', 'hired').count<{ count: string }[]>('id as count');
    const [thisMonth] = await db('candidates').where('status', 'hired').where('hired_at', '>=', monthStart).count<{ count: string }[]>('id as count');
    return { total: Number(total?.count ?? 0), this_month: Number(thisMonth?.count ?? 0) };
  },

  /** Candidates grouped by their current stage's type — the pipeline funnel, across every recruitment. */
  async funnel(): Promise<RecruitmentDashboard['funnel']> {
    const rows = await db('candidates as c').join('recruitment_stages as s', 's.id', 'c.stage_id')
      .groupBy('s.stage_type').select('s.stage_type', db.raw('count(c.id)::int as count'));
    return rows.map((row) => ({ stage_type: row.stage_type as StageType, count: Number(row.count) }));
  },

  async interviewsUpcoming(now: Date): Promise<number> {
    const [row] = await db('interviews').where('status', 'scheduled').where('scheduled_at', '>=', now).count<{ count: string }[]>('id as count');
    return Number(row?.count ?? 0);
  },

  /** Applications per month of the year (the month the candidate applied). */
  async applicationsByMonth(from: string, to: string): Promise<{ month: number; count: number }[]> {
    const rows = await db('candidates').whereBetween('created_at', [from, to])
      .groupByRaw('extract(month from created_at)').select(db.raw('extract(month from created_at)::int as month'), db.raw('count(id)::int as count'));
    return rows.map((row) => ({ month: Number(row.month), count: Number(row.count) }));
  },

  async upcomingInterviews(now: Date): Promise<RecruitmentDashboard['upcoming_interviews']> {
    return db('interviews as i').join('candidates as c', 'c.id', 'i.candidate_id').join('recruitments as r', 'r.id', 'c.recruitment_id')
      .where('i.status', 'scheduled').where('i.scheduled_at', '>=', now)
      .orderBy('i.scheduled_at', 'asc').limit(6)
      .select('i.id', 'c.name as candidate_name', 'r.title as recruitment_title', 'i.scheduled_at', 'i.mode') as unknown as Promise<RecruitmentDashboard['upcoming_interviews']>;
  },

  async recentHires(): Promise<RecruitmentDashboard['recent_hires']> {
    return db('candidates as c').join('recruitments as r', 'r.id', 'c.recruitment_id').where('c.status', 'hired')
      .orderBy('c.hired_at', 'desc').limit(6)
      .select('c.id', 'c.name', 'r.title as recruitment_title', DATE('c.hired_at', 'hired_at')) as unknown as Promise<RecruitmentDashboard['recent_hires']>;
  },
};
