import { db } from '../../config/database.js';

/** Data access for `user_preferences` (one JSON value per user and key). */
export const preferenceRepository = {
  async list(userId: number): Promise<Record<string, unknown>> {
    const rows = await db('user_preferences').where({ user_id: userId }).select('key', 'value');
    return Object.fromEntries(rows.map((row: { key: string; value: unknown }) => [row.key, row.value]));
  },

  count(userId: number): Promise<number> {
    return db('user_preferences').where({ user_id: userId }).count<{ count: string }[]>('* as count').then(([row]) => Number(row?.count ?? 0));
  },

  exists(userId: number, key: string): Promise<boolean> {
    return db('user_preferences').where({ user_id: userId, key }).first('key').then(Boolean);
  },

  async save(userId: number, key: string, value: unknown): Promise<void> {
    await db('user_preferences').insert({ user_id: userId, key, value: JSON.stringify(value), updated_at: db.fn.now() })
      .onConflict(['user_id', 'key']).merge(['value', 'updated_at']);
  },

  async remove(userId: number, key: string): Promise<void> {
    await db('user_preferences').where({ user_id: userId, key }).delete();
  },
};
