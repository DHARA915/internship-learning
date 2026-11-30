import pool from '../config/db.js';
import type { Role, UserRow } from '../models/user.model.js';

const COLUMNS = 'id, name, email, password_hash, role, is_active, created_at';

export const userRepository = {
  async findByEmail(email: string): Promise<UserRow | undefined> {
    const { rows } = await pool.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE lower(email) = lower($1)`, [email]);
    return rows[0];
  },

  async findById(id: string): Promise<UserRow | undefined> {
    const { rows } = await pool.query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
    return rows[0];
  },

  async create(data: { name: string; email: string; passwordHash: string; role?: Role }): Promise<UserRow> {
    const { rows } = await pool.query<UserRow>(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [data.name, data.email, data.passwordHash, data.role ?? 'user'],
    );
    return rows[0]!;
  },
};

export default userRepository;
