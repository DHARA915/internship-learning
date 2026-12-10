# WorkSync: working rules

## Naming
- Every variable, parameter, loop variable, destructured name and catch variable gets a meaningful name that says what it holds: `employeeListState` and `state`, not `s` and `st`; `dashboardWidget`, not `w`; `row`, not `r`; `queryClient`, not `qc`; `event` / `error`, not `e`; `index`, not `i`.
- Name a callback parameter after one item of the list it walks (`rows.map((row) => ...)`), and a state updater parameter `previous<State>`. Name a `useAppSelector` result after what it selects.
- Names a library or framework fixes may stay: `id`, `db`, `cn`, `z`, `s3`, `_` (unused), and import aliases (`PERMISSIONS as P`) are left as they are.
- Do not shadow an outer name; pick a clearer one instead.

## Common components (strict)
- Before writing any raw HTML element (`<button>`, `<input>`, `<select>`, `<table>` ...), look in `frontend/src/components/ui` and `frontend/src/components/common`. If a component exists for it, use it. Every button is the `Button` component (`variant`, `size`, `className`), never a bare `<button>`.
- Look at a similar screen first and reuse the component it uses (row actions, filter drawer, toolbar, dialogs, tabs, pagination, search, file drop).
- If the look you need is missing, adjust it with `className` on the common component. Changing the common component itself (a new variant, size or prop) needs the user's permission first.

## Commit and push (strict)
- Before every `git commit` and every `git push`, on any branch (feature branches and `dev` alike), ask the user for permission and wait for the answer.
- When asking, list the changed files, any new dependencies, and the checks that were run.
- Every time (when asking, and again in the report after "commit and push") give the file list as a table: **created** files (count) and **updated** files (count) with the total, one line each saying what it is for, and a second list of the **reusable components, hooks and helpers** the work used (common / ui components, shared hooks, shared module files) and which new reusable pieces were added. Never skip this, even for a small change.
- An earlier approval does not cover later commits or pushes; ask again each time.
- Never commit `.env`, uploads, or `WorkSync/docs/` (kept untracked on purpose).

## Branching (strict)
- Every submodule is built on its own branch, created from the latest `dev`: `feature/<module>-<submodule>` (for example `feature/attendance-clock`).
- When a submodule is finished, tested and approved by the user, it is merged into `dev`. The next submodule branches from the updated `dev`.
- `main` receives `dev` only when the whole module is complete and the user says so (a fast-forward, after a final check on `dev`).
- Never delete branches. Never force-push `dev` or `main`.

## Permissions
- All permissions live in `backend/src/permissions` (one file per module in `modules/`, joined in `registry.ts`). Never define keys anywhere else.
- A new module: add `modules/<module>.permissions.ts` and register it in `registry.ts`; run `npm run db:seed`. No migration unless a key is renamed or removed.
- Keys are `module.feature.action`; use the standard actions (view, create, edit, delete, approve, export) unless a module truly needs another.

## UI standards (Horilla-style HRMS)
- Match Horilla's look and flow. Reuse the common components (`DataTable`, `RowActionButton`, `RowActionSpacer`, `FilterDrawer`, `Dialog`, `ConfirmDialog`, `FormField`, `Button`, `Badge`, `Tabs`, `Pagination`, `SearchInput`). Row actions are icon buttons with a label (tooltip / aria-label), never text buttons; icons align in fixed columns across rows.
- Approve is a green check, Reject a red X, both on the row and both ask "Are you sure?" first (reject asks for a reason). Irreversible actions always confirm.
- A filter field with exactly one option (single shift, one department, ...) is shown as fixed selected text, no dropdown. Filter lists only offer values inside the viewer's permission scope.
- One colour means one thing (see `modules/attendance/shared/stateColors.ts` and `StateBadge`): green Confirmed/Approved, amber Pending, purple Request waiting, blue Overtime approved, teal Working, red Rejected/Late, pink Early Out, slate Short. A tab, chip, badge, dot and cell for the same state share its colour; an active chip/tab looks like every other active one.
- Legend / quick filter chips above a list use `QuickFilters` (`frontend/src/components/common/QuickFilters.tsx`): one click filters, a second clears, an active chip looks like every other one. A list with several rows per person per category (for example leave types) gets one chip per category. Chips and the Filter drawer share the same values.
- Phone and tablet widths must work. Time inputs are HH:MM masked; the user never types ":".
- Never change a shared/common component without the user's permission (see Common components).

## Permissions and access (every feature)
- Every route is `authorize(key)`; every list/detail also applies the scope (own, direct_reports, all). A user can never read or change another person's data outside their scope, nor decide their own request.
- The UI offers only what the server's `can` flags allow; the server is the source of truth and re-checks on every write. Views a user cannot use are not shown.
- Roles: employee (own), reporting manager (direct reports), HR executive and HR manager (all; delete only HR manager / admin), admin (no employee record).

## Attendance rules (do not break)
- One `attendances` row per employee per day. A clean day confirms itself at check-out; otherwise it is Pending and is confirmed only by approving the employee's request (no direct manager confirm). HR creating/editing a day confirms it. Confirmed days refuse time changes and new requests.
- Tolerance 10 minutes (or the shift grace if larger) for Late, Early Out, Short and Day Credit. Overtime counts from 30 minutes; approved overtime on Confirmed days is what payroll uses (`attendanceOvertimeService`).
- An employee edits or deletes their own request until it is approved; a rejected one can be corrected and re-sent. Deleting a day deletes its requests. Sessions are limited to 16 hours.
- Day Credit: Full >= minimum - tolerance, Half >= half the minimum, Absent below, none when the shift has no minimum.

## Working method
- Plan first for anything non-trivial; build one submodule at a time; keep the answer short and the tokens low.
- Before saying "done": backend `npx tsc --noEmit`, `npx eslint src tests`, `npx vitest run`; frontend `npx tsc -p tsconfig.app.json --noEmit` (run in `frontend`), `npx eslint src`, `npx vitest run`, `npx vite build`; then check the real app per role (employee, manager, HR, admin) including profile tabs. Report failures honestly.
- Tests use meaningful names (see Naming). Fix a broken test only when the behaviour change is intended.
- Demo data: use the existing tables and seeders only (no new demo database). Reload with `npm run db:reset-attendance`; after manual testing delete the test rows and stop dev servers.
- Dependencies: install only compatible ones, pin exact versions, and tell the user.
- Screenshots and scratch files go in the scratchpad folder, never in the repo.
- Commit messages end with the `Co-Authored-By` and `Claude-Session` lines given by the session. Do not merge into `dev` or `main` unless the user says so.

## Choosing several employees (strict)
- Whenever a form needs more than one employee, use `EmployeesField` (`frontend/src/components/common/EmployeesField`): a searchable multiselect plus the **Filter** button that opens the employee picker (name or badge, work info, joining date, tick or select all) and an avatar stack of the chosen people, as in Policies & Discipline → Take An Action. Never a bare multiselect of employees.
- Feed it with `usePickerEmployees(<the page's permission>)`: the employees the viewer's scope reaches, with the work info the picker filters on. When the server already decides who may be chosen, keep that list and add the work info with `withWorkInfo(list, scoped)`.
- The server still checks that every chosen employee is in the user's scope.

## Add (create) rules
- Every "Create" / "Add" / "Apply" opens the shared `Dialog` with `FormField` inputs (never a bare `<input>`/`<select>`), a primary `Button` to submit and an outline `Button` to cancel; the dialog title says what is created ("Create Attendance", "Request Overtime").
- Show a Create button only when the user has the `create` permission (and, for rows, the server's `can` flag). A user creates only inside their scope: employees for themselves, managers for their reports, HR for everyone.
- Validate on both sides: the same rules in the form (inline field errors, disabled submit while pending) and in the server validator. The server error message is shown to the user (`toast.error`) and the dialog stays open so nothing typed is lost.
- On success: close the dialog, `toast.success("<What> created.")`, and refresh the list through the query-key invalidation (no manual reloads). The new row appears in the current tab or filter.
- Editing reuses the same dialog and form as creating (`mode: 'create' | 'edit'`), prefilled; do not write a second form.
- Do not allow duplicates the business forbids (one day per employee, one open request per day, ...); refuse with a clear message (409 / 422), not a silent overwrite.

## Delete rules
- Every delete goes through `ConfirmDialog` ("Are you sure you want to delete <name/date>? This cannot be undone." with a danger "Delete" button); never delete on a single click. Bulk delete shows the count.
- Show the delete icon (red `Trash2` in a `RowActionButton`, label "Delete ...") only when the permission AND the server's `can.delete` flag allow it, and only for rows in the user's scope. The server re-checks both.
- Respect state: a decided / approved / confirmed record is not deletable by its owner; a record other data depends on is blocked with a clear message or its dependents are removed in the same transaction (for example deleting a day removes its requests). Never leave orphans; never use a hard delete where the module archives.
- Prefer archive over delete for people, configuration and anything referenced elsewhere. Only the roles named in the module's rules (for attendance: HR Manager and Admin) can hard-delete.
- On success: close the dialog, `toast.success("<What> deleted.")`, invalidate the list; on failure show the server message and close or keep the dialog consistently with the other screens.
- Tests: for each delete, one test that the icon is hidden without permission, one that the confirmation is required, one that the request is sent after "Delete".

## Coding standard and common components (strict)
- Before writing any new UI, find the closest existing screen and copy its structure. Look in `frontend/src/components/ui` (button, input, select, combobox, multi-combobox, textarea, switch, tabs, dialog, alert-dialog, sheet, badge, avatar, dropdown-menu, label) and `frontend/src/components/common` (DataTable, FilterDrawer, Pagination, SearchInput, SelectionBar, ActionsMenu, ColumnChooser, TabbedCard, FileDrop, EmptyState, PageLoader, form-field, GroupedList, ColorTag, dashboard widgets, settings-list). Use them; do not rebuild them in a page.
- A page is thin: data hooks in `hooks/queries`, columns / filter sections / labels in `constants`, helpers in `utils`, shared pieces in the module's `shared` folder. Extract a hook or component when the same logic is used twice (for example `useRequestDecision`); do not copy-paste between pages.
- Naming follows the Naming section: meaningful names everywhere, no one-letter variables, no shadowing.
- TypeScript strict: no `any`, no non-null `!` unless the value was just checked, no unused code or imports, no dead props. Types live next to the module (`types/`).
- Server code keeps the layers: route (authorize + validate) -> controller -> service (rules) -> repository (SQL). No SQL in services, no business rules in controllers or the UI. Use one transaction for multi-table writes.
- Data access is scoped in the repository/service for every read and write; never trust ids sent by the client.
- A module's folder layout: `<module>/<module>.routes.tsx`, `index.ts` (public API), `submodules/<name>/{components,constants,hooks,pages,services,types}` and a small `shared/` only for what several submodules use. Do not park a submodule's own types, services or constants in `shared`.
- Styling uses the Tailwind tokens (`bg-card`, `text-text-soft`, `border-border`, ...) and `cn()`; no hard-coded hex colours or inline styles. State colours come from `stateColors`.
- Comments explain why, not what; no commented-out code; no `console.log`.
- Every new feature ships with tests (backend rules, frontend behaviour per role) and keeps all existing tests green; update a test only when the behaviour change is intended.

## Leave module (configuration first)
- Branch `feature/leave-module`. Phase 1 is the configuration the other leave pages rely on: Leave Types (archive rather than delete), Holidays (one-off or yearly, for everyone or chosen departments / positions / employees), Company Leaves (weekly offs by ISO weekday, every week or the n-th of the month), Restricted Leave Periods (dates when leave is blocked, with leave types still allowed). Every one has its own permission feature (`leave.<feature>.view/create/edit/delete`): everyone views, HR executive creates/edits holidays, weekly offs and restricted periods, HR manager does the rest.
- Date rules shared by later leave pages live in `backend/src/utils/leaveCalendar.ts` (`isWeeklyOff`, `isHolidayOn`, `eachDate`, `rangesOverlap`); count leave days with them, never re-implement.
- Decisions: no Leave Allocation Requests (HR adds days in Assigned Leave). My Leave Requests: everyone manages their own. Leave Requests: the reporting manager (or HR) approves / rejects. Leave Balance: employee own; reporting manager gets My Balance + Team Balance tabs; HR and admin see everyone. Assigned Leave: HR and admin only.
- Balances (`leave_balances`, one per employee and leave type, with `leave_ledger` history): available = assigned + carry forward - used. HR assigns the same days to many employees (EmployeesField), a type with no yearly limit (0 days) has no balance, nobody gets a type twice, nobody changes their own balance except Super Admin, a balance cannot go below the days already used, and one with leave used is kept (lower it instead). Every change writes a ledger row inside the same transaction, with the row locked.
- Leave requests (next) must: validate against the free days (balance minus days waiting), deduct on approve (move waiting to used + ledger row), release on reject / cancel, refund on cancel after approval, and lock the balance row while doing it. Permissions: `leave.leave_balance.view`, `leave.assigned_leave.*` (admin edits them in Settings > Roles & permissions).
- My Leave Requests (`leave_requests`, own scope only, `leave.my_leave_request.*`): one rule check (`check` in `leave.request.service.ts`) serves the live preview under the form and the save. It counts days with `leaveCalendar` (weekly offs and holidays that apply to the employee, skipped when the type says so; half days 0.5), then enforces the longest request, restricted periods (unless the type is allowed), the employee's own overlapping leave (a morning and an afternoon of one day do not clash), the free days (balance - used - days waiting) and a required attachment. A type with no yearly limit has no balance. Dates: up to 7 days back, up to a year ahead.
- A waiting request holds its days back but changes no balance. Only approval spends days (`used_days` up, ledger `used`, `request_id` set); cancelling approved leave that has not started refunds them (ledger `refunded`); a type that needs no approval is approved and spent at once. Every balance move happens in one transaction with the balance row locked (`lockBalance`, `lockStatus`). An employee changes a waiting or rejected request (a rejected one goes back to Requested), cancels a waiting one or an approved one that has not started, and deletes anything not approved; HR cancels leave that has started (Leave Requests step).
- Leave Requests (`leave.leave_request.view/approve/edit`, `/api/leave/requests`): the approver's list. Scope is the permission scope (reporting manager = `direct_reports`, HR = `all`); a person's own requests never appear (they are in My Leave Requests) and nobody decides their own leave (Super Admin excepted). Approve locks the request and the balance in one transaction, re-checks the free days (balance - used >= days, else 409 with the numbers), then `repo.deduct`; reject needs a reason and moves no days; `edit` = HR cancels approved leave (also started leave) and `repo.refund` gives the days back. Bulk approve / reject decide each request on its own and return `{ done, skipped }`. Approvers whose `leave_request.view` scope reaches the employee can download the attachment (`requireFileAccess`). Frontend page: `leave-requests` submodule, opens on `status=requested`, row Approve / Reject / Cancel icons with confirm, `useRowSelection` + `SelectionBar` for bulk, details window shows the balance and who else is off. `RejectDialog` is common (`components/common/RejectDialog.tsx`) and used by Attendance and Leave.
- Leave Dashboard (`leave.dashboard.view`, `/api/leave/dashboard?view=own|team`): like the Attendance dashboard, a person with only `own` scope sees their own numbers whatever the tab says; `direct_reports` / `all` get a second Team Leave tab (a manager's team, or everyone for HR; Super Admin only the company view). Own = balances, days taken, waiting requests, upcoming leave; team = on leave today, starting this week, waiting for a decision (only if the person may view leave requests), the year by month and type. Month totals use the month the leave starts. Holidays shown are company-wide ones, next occurrence only (`nextHolidays`).
- Balance cycles (`leave.job.ts`, `leave.cycle.service.ts`, `leave_balances.cycle_start` / `carryforward_expires_on`): hourly and at start-up. When a type's latest reset date (`latestResetDate`: yearly on reset_month/day, default 1 Jan; monthly on reset_day) is later than a balance's `cycle_start`, that balance starts a new cycle in its own transaction with the row locked: assigned = the type's yearly limit, what is left carries over up to `carryforward_max` (expiry date when the type has one), used restarts at the days already approved for dates inside the new cycle. Ledger rows (`reset`, `carryforward`, `used`) explain it. Unused carried days past their expiry are taken off (leave uses carried days first). Inactive employees and types without a limit or reset are skipped. Test the job with `leaveCycleService.run(new Date(...))` and restore the demo balances afterwards (it touches every balance).
- Next: the attendance link (approved leave shown on attendance).
- Folder structure (same as Attendance and Employee): every submodule owns its `components/`, `constants/`, `hooks/`, `pages/` (tests beside the page), `services/` and `types/`, plus its `<name>.routes.tsx`. Types, services, columns and options belong in the submodule they describe (for example `leave-types/types/leaveType.types.ts`, `company-leaves/constants/companyLeave.options.ts`). A submodule may import from a sibling that owns the thing (Assigned Leave reads `leave-balance/types`), never the other way round for the same thing twice. `modules/leave/shared/` holds only what several submodules use: the page shell `LeaveConfigPage`, the `LeaveDetailDialog`, `leave.format.ts` helpers and the `useListFilters` hook. The module's `index.ts` is the only public door (services and types the global `hooks/queries/leave` use).
- Frontend pages share `modules/leave/shared/LeaveConfigPage.tsx` (title, search, filter, create, grid); add new config-style pages with it.
