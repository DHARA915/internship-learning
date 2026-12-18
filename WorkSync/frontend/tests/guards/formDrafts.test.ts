import { describe, expect, it } from 'vitest';

/**
 * A Create form keeps what was typed when it is closed (Escape, outside click, ✕, Cancel) until it is saved: it is built with `useDraftForm`
 * (`hooks/common/useDraftForm.ts`) and calls `clearDraft()` after a successful save. Edit forms pass `key: null` and behave like `useForm`.
 * A form that is not a Create form (or must never keep its values) is listed here with why, so adding one shows in review.
 */
const NOT_DRAFTED = new Map<string, string>([
  ['modules/auth/components/LoginForm.tsx', 'sign-in: a password must never be kept'],
  ['modules/auth/pages/ChangePasswordPage.tsx', 'passwords must never be kept'],
  ['components/common/ActionDialog.tsx', 'the confirmation reason box of a decision, not a record being created'],
  ['modules/payroll/submodules/payslips/components/MarkPaidDialog.tsx', 'a decision on existing payslips (the pay date), not a record being created'],
  ['modules/payroll/submodules/configuration/components/PayrollSettingsPanel.tsx', 'edits the one settings row; never creates'],
  ['modules/assets/submodules/assets/components/AssetItemFormDialog.tsx', 'edits an existing unit (serial, status); never creates'],
  ['modules/assets/submodules/request-allocation/components/ApproveRequestDialog.tsx', 'a decision on an existing request, not a record being created'],
  ['modules/employee/submodules/employees/components/profile/DocumentsTab.tsx', 'upload dialog: the only thing worth keeping is the file, which is never stored'],
  ['modules/employee/submodules/employees/components/profile/NotesTab.tsx', 'an inline note box on a profile, not a dialog that closes'],
  ['modules/employee/submodules/work-schedules/components/RosterEditDialog.tsx', 'edits a day of an existing roster; never creates'],
  ['modules/employee/submodules/requests/components/DocumentUploadDialog.tsx', 'uploads a file to an existing request; the file is never stored'],
  ['modules/employee/submodules/requests/components/RequestComments.tsx', 'an inline reply box under a request, not a dialog that closes'],
  ['modules/settings/submodules/users/components/EditRolesDialog.tsx', 'edits the roles of an existing login; never creates'],
  ['modules/settings/submodules/roles/components/RoleEditor.tsx', 'edits an existing role; never creates'],
  ['modules/recruitment/submodules/recruitments/components/StageFormDialog.tsx', 'hands a stage back into the recruitment form, which keeps its own draft'],
  ['modules/recruitment/submodules/pipeline/components/RejectCandidateDialog.tsx', 'a decision on an existing candidate, not a record being created'],
  ['modules/recruitment/submodules/interviews/components/InterviewFeedbackDialog.tsx', 'feedback on an existing interview, not a record being created'],
]);
const SOURCES = import.meta.glob<string>('../../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });
const relative = (file: string) => file.replace('../../src/', '');
const formFiles = () => Object.keys(SOURCES).filter((file) => /\buseForm\s*[<(]/.test(SOURCES[file] ?? '') && !relative(file).startsWith('hooks/common/useDraftForm'));
const draftFiles = () => Object.keys(SOURCES).filter((file) => /\buseDraftForm\s*[<(]/.test(SOURCES[file] ?? '') && !relative(file).startsWith('hooks/common/useDraftForm'));

describe('create forms keep their draft', () => {
  it('every form using useForm is a listed exception (use useDraftForm for a Create form)', () => {
    const offenders = formFiles().map(relative).filter((file) => !NOT_DRAFTED.has(file));
    expect(offenders).toEqual([]);
  });

  it('the exception list has no file that is gone or now uses useDraftForm', () => {
    const stale = [...NOT_DRAFTED.keys()].filter((file) => !formFiles().some((name) => relative(name) === file));
    expect(stale).toEqual([]);
  });

  it('every form with a draft clears it after a successful save', () => {
    const offenders = draftFiles().filter((file) => !/\bclearDraft\b/.test(SOURCES[file] ?? '')).map(relative);
    expect(offenders).toEqual([]);
  });
});
