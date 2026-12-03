/** Account security settings (NIST SP 800-63B-4, OWASP Authentication cheat sheet). */
export const PASSWORD_MIN_LENGTH = 15;
/** bcrypt only reads the first 72 bytes, so longer passwords are refused rather than silently cut. */
export const PASSWORD_MAX_LENGTH = 64;
export const PASSWORD_MAX_BYTES = 72;
export const BCRYPT_COST = 12;
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
export const TEMP_PASSWORD_TTL_HOURS = 72;
