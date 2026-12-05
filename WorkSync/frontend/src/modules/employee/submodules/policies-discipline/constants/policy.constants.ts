/** Same limits as the server (backend config/uploads.ts). */
export const POLICY_FILE_TYPES: Record<string, string> = {
  'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG',
  'application/msword': 'Word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'application/vnd.ms-excel': 'Excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel',
};
export const POLICY_FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx';
export const POLICY_FILE_MAX_BYTES = 5 * 1024 * 1024;
export const POLICY_MAX_FILES = 5;
export const POLICY_TITLE_MAX = 200;
