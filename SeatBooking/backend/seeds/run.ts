import bcrypt from 'bcryptjs';
import pool from '../src/config/db.js';

const USERS = [
  { name: 'Admin', email: 'admin@seatbook.com', password: 'Admin@123', role: 'admin' },
  { name: 'Aarav Shah', email: 'user@seatbook.com', password: 'User@123', role: 'user' },
  { name: 'Diya Patel', email: 'diya@seatbook.com', password: 'Diya@1234', role: 'user' },
  { name: 'Rohan Desai', email: 'rohan@seatbook.com', password: 'Rohan@123', role: 'user' },
];

async function seed() {
  for (const u of USERS) {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (lower(email)) DO NOTHING`,
      [u.name, u.email, await bcrypt.hash(u.password, 10), u.role],
    );
  }
  console.log('Seed complete:');
  USERS.forEach((u) => console.log(`  [${u.role}] ${u.email} / ${u.password}`));
}

seed()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());