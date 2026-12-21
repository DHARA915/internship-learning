import { lazy, Suspense } from 'react';

// The Project module's own page, loaded when the tab is opened (the module also reads from Employee, so it is not imported up front).
const TimesheetsPage = lazy(() => import('@/modules/project/submodules/timesheets/pages/TimesheetsPage'));

/**
 * Employee profile → Timesheet: this tab only ever shows on your own profile (never someone else's — see `tabNeeds` in
 * EmployeeProfilePage), so it works exactly like the Timesheets menu's own "My Timesheets": Log Time, Edit and Delete included.
 */
export function TimesheetTab({ employeeId }: { employeeId: number }) {
  return (
    <Suspense fallback={<p className="text-sm text-text-soft">Loading…</p>}>
      <TimesheetsPage employeeId={employeeId} />
    </Suspense>
  );
}
