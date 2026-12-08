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
  async insert(auditEntry: AuditEntry): Promise<void> {
    await db('audit_log').insert({
      actor_id: auditEntry.actorId, action: auditEntry.action, target_type: auditEntry.targetType ?? null, target_id: auditEntry.targetId ?? null,
      details: auditEntry.details ? JSON.stringify(auditEntry.details) : null, ip: auditEntry.ip ?? null,
    });
  },

  async list(queryBuilder: { page: number; per_page: number; action?: string; target_type?: string; target_id?: number }) {
    const base = db('audit_log as a').leftJoin('users as u', 'u.id', 'a.actor_id');
    if (queryBuilder.action) base.where('a.action', queryBuilder.action);
    if (queryBuilder.target_type) base.where('a.target_type', queryBuilder.target_type);
    if (queryBuilder.target_id) base.where('a.target_id', queryBuilder.target_id);
    const [[count], rows] = await Promise.all([
      base.clone().count<{ count: string }[]>('a.id as count'),
      base.clone().orderBy('a.id', 'desc').limit(queryBuilder.per_page).offset((queryBuilder.page - 1) * queryBuilder.per_page)
        .select('a.id', 'a.action', 'a.target_type', 'a.target_id', 'a.details', 'a.ip', 'a.created_at', 'u.username as actor'),
    ]);
    return { data: rows, total: Number(count?.count ?? 0), page: queryBuilder.page, per_page: queryBuilder.per_page };
  },
};
