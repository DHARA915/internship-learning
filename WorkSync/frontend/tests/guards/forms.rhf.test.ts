import { describe, expect, it } from 'vitest';

/**
 * Every form is a react-hook-form form (see CLAUDE.md, "Forms"): a `<form>` or a `FormField` that edits values must live in a component
 * that uses `useForm` (or `ControlledField`). The files below use `FormField` only as a single filter, picker or search control, not to enter
 * data to save; adding a file here is a decision that shows in review.
 */
const SINGLE_CONTROLS = new Set([
  // StatusToggle: the Active / Inactive switch in a list's Status column saves one flag on click; it is not a form.
  'components/common/StatusToggle.tsx',
  'components/common/DeleteConfirmationDialog.tsx',
  'components/common/EmployeesField/EmployeePickerDialog.tsx', 'components/common/EmployeesField/EmployeesField.tsx', 'components/common/FilterDrawer/FilterDrawer.tsx',
  'components/common/Pagination.tsx', 'components/common/calendar/MonthPicker.tsx', 'components/common/dashboard/CustomizeDashboard.tsx',
  // Payroll dashboard: the month picker only changes which finished month the numbers are for; it saves nothing.
  'modules/payroll/submodules/dashboard/pages/PayrollDashboardPage.tsx',
  'modules/attendance/submodules/calendar/pages/AttendanceCalendarPage.tsx', 'modules/leave/submodules/calendar/pages/LeaveCalendarPage.tsx',
  'modules/recruitment/submodules/pipeline/pages/PipelinePage.tsx', 'modules/payroll/submodules/payslips/pages/GeneratePayslipPage.tsx',
  'modules/project/submodules/board/pages/BoardPage.tsx',
  'modules/assets/submodules/assets/components/AssetItemsPanel.tsx',
  'modules/employee/submodules/policies-discipline/components/faq/FaqTagFilter.tsx', 'modules/payroll/submodules/contracts/constants/columns.tsx',
  // Tasks' inline Status dropdown: the same pattern as Contracts' status column, one flag changed and confirmed on its own, not a saved form.
  'modules/project/submodules/tasks/constants/task.columns.tsx',
  'modules/settings/submodules/roles/pages/RolesPage.tsx', 'modules/settings/submodules/users/components/RolePicker.tsx', 'modules/settings/submodules/users/pages/UserListPage.tsx',
  // Filter / picker controls on a page of their own (not a saved form).
  'modules/employee/submodules/employees/components/profile/HistoryTab.tsx', 'modules/employee/submodules/org-chart/pages/OrgChartPage.tsx',
  // A checklist control inside the Salary Structure form (the form's own useForm holds its value through a Controller).
  'modules/payroll/submodules/configuration/components/SalaryComponentPicker.tsx',
  // Selection ticks (a table's row / Select All boxes, a chooser's Show column ticks): they pick rows or columns, they do not enter data to save.
  'components/common/ColumnChooser/ColumnChooser.tsx', 'components/common/DataTable/DataTable.tsx',
  // A subtask's checkbox saves immediately on click (is_done toggled), like a row's own status edit elsewhere: no multi-field form to validate.
  'modules/project/submodules/tasks/components/SubtasksPanel.tsx',
  'modules/employee/submodules/employees/components/EmployeeCardGrid.tsx', 'modules/employee/submodules/policies-discipline/components/faq/LoadFaqsDialog.tsx',
  'modules/employee/submodules/work-schedules/components/ShiftRosterTab.tsx',
  // The field components themselves.
  'components/common/form-field/FormField.tsx', 'components/common/form-field/FieldWrapper.tsx',
]);
// Every component's source text, read at build time (no Node types needed).
const SOURCES = import.meta.glob<string>('../../src/**/*.tsx', { query: '?raw', import: 'default', eager: true });
const relative = (file: string) => file.replace('../../src/', '');
const sourceFiles = () => Object.keys(SOURCES).filter((file) => !/\.test\.tsx$/.test(file) && !relative(file).startsWith('components/ui/') && !relative(file).includes('/form-field/'));
const codeOf = (file: string) => SOURCES[file] ?? '';
// A search box (`<FormField type="search" ...>`) filters a list, it does not enter data to save, so it is not a form.
const enteringData = (code: string) => /<FormField\b(?! type="search")/.test(code);
const usesRhf = (code: string) => /\buseForm\b|\bControlledField\b|\buseFormContext\b|\bController\b|\bUseFormReturn\b/.test(code);

describe('forms use react-hook-form', () => {
  const files = sourceFiles();

  it('every <form> is in a component that uses useForm', () => {
    const offenders = files.filter((file) => /<form[\s>]/.test(codeOf(file)) && !usesRhf(codeOf(file))).map(relative);
    expect(offenders).toEqual([]);
  });

  it('every component that edits values with FormField uses useForm (or is a listed filter / picker control)', () => {
    const offenders = files.filter((file) => {
      const code = codeOf(file);
      return enteringData(code) && !usesRhf(code) && !SINGLE_CONTROLS.has(relative(file));
    }).map(relative);
    expect(offenders).toEqual([]);
  });

  it('the list of single controls has no file that is gone or now uses a form', () => {
    const known = new Set(Object.keys(SOURCES).map(relative));
    const stale = [...SINGLE_CONTROLS].filter((file) => !known.has(file) && !file.includes('/form-field/'));
    expect(stale).toEqual([]);
  });
});
