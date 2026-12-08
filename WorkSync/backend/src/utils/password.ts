import { randomInt } from 'node:crypto';
import { PASSWORD_MAX_BYTES, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../constants/auth.js';

/** Commonly used and breached passwords / patterns (checked case-insensitively, ignoring digits and symbols at the end). */
const BLOCKLIST = new Set([
  'password', 'passw0rd', 'password1', 'password123', 'qwerty', 'qwertyuiop', 'qwerty123', 'asdfghjkl', 'zxcvbnm', 'letmein',
  'welcome', 'welcome1', 'welcome123', 'admin', 'administrator', 'admin123', 'iloveyou', 'monkey', 'dragon', 'football', 'baseball',
  'sunshine', 'princess', 'starwars', 'trustno1', 'superman', 'batman', 'master', 'shadow', 'whatever', 'changeme', 'default',
  'secret', 'login', 'abc123', 'abcdef', 'abcdefgh', '123456', '1234567', '12345678', '123456789', '1234567890', '111111', '000000',
  'worksync', 'horilla', 'company', 'mycompany', 'employee', 'manager', 'hrmanager', 'summer', 'winter', 'spring', 'autumn',
]);
const SEQUENCES = ['abcdefghijklmnopqrstuvwxyz', 'qwertyuiopasdfghjklzxcvbnm', '01234567890'];

const core = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+$/g, '').replace(/^[^a-z0-9]+/g, '');

/** Returns why a new password is not acceptable, or null when it is fine. No composition rules (NIST). */
export function passwordProblem(password: string, personal: (string | null | undefined)[] = []): string | null {
  const length = [...password].length;
  if (length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters`;
  if (length > PASSWORD_MAX_LENGTH || Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) return `Use at most ${PASSWORD_MAX_LENGTH} characters`;
  const lower = password.toLowerCase();
  if (new Set(lower).size <= 3) return 'Avoid repeating the same few characters';
  if (SEQUENCES.some((seq) => seq.includes(lower) || seq.split('').reverse().join('').includes(lower))) return 'Avoid simple sequences';
  if (BLOCKLIST.has(core(password)) || BLOCKLIST.has(core(password).replace(/\d+$/, ''))) return 'This password is too common. Choose another';
  const words = personal.flatMap((part) => (part ?? '').toLowerCase().split(/[\s@._-]+/)).filter((item) => item.length >= 4);
  if (words.some((word) => lower.includes(word))) return "Don't include your name, username or email";
  return null;
}

/** Random one-time password, e.g. "Kx7m-9Pq2-Rt4w-Zb8n" (no look-alike characters). Never stored in plain text. */
export function generateTemporaryPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => chars[randomInt(chars.length)]).join('')).join('-');
}
