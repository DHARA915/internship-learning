import bcrypt from 'bcryptjs';

const ROUNDS = 10;
// Compared against when the email doesn't exist, so response time doesn't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', ROUNDS);

export const hashPassword = (plain: string) => bcrypt.hash(plain, ROUNDS);
export const comparePassword = (plain: string, hash: string | undefined) => bcrypt.compare(plain, hash ?? DUMMY_HASH);
