import { logger } from '../../config/logger.js';
import { auditRepository, type AuditEntry } from '../../repositories/audit/audit.log.repository.js';

/** Security audit trail (logins, account and permission changes). A failed write is logged, never fatal. */
export const auditService = {
  async record(entry: AuditEntry): Promise<void> {
    try {
      await auditRepository.insert(entry);
    } catch (err) {
      logger.error({ err, action: entry.action }, 'Audit log write failed');
    }
  },
  list: auditRepository.list,
};
