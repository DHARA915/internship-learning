import { db } from '../../config/database.js';

export interface AuditEntry {
  actorId: number | null;
  action: string;
  targetType?: string;
  targetId?: number | null;
  details?: Record<string, unknown>;
  ip?: string | null;
}

export const auditRepository = {
  async insert(e: AuditEntry): Promise<void> {
    await db('audit_log').insert({
      actor_id: e.actorId, action: e.action, target_type: e.targetType ?? null, target_id: e.targetId ?? null,
      details: e.details ? JSON.stringify(e.details) : null, ip: e.ip ?? null,
    });
  },

  async list(q: { page: number; per_page: number; action?: string; target_type?: string; target_id?: number }) {
    const base = db('audit_log as a').leftJoin('users as u', 'u.id', 'a.actor_id');
    if (q.action) base.where('a.action', q.action);
    if (q.target_type) base.where('a.target_type', q.target_type);
    if (q.target_id) base.where('a.target_id', q.target_id);
    const [[count], rows] = await Promise.all([
      base.clone().count<{ count: string }[]>('a.id as count'),
      base.clone().orderBy('a.id', 'desc').limit(q.per_page).offset((q.page - 1) * q.per_page)
        .select('a.id', 'a.action', 'a.target_type', 'a.target_id', 'a.details', 'a.ip', 'a.created_at', 'u.username as actor'),
    ]);
    return { data: rows, total: Number(count?.count ?? 0), page: q.page, per_page: q.per_page };
  },
};
