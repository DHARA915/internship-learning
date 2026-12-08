import { P } from '../../constants/permissions.js';
import { today } from '../../utils/date.js';
import { addDays } from '../../utils/rotation.js';
import { accessService } from '../access/access.service.js';
import { employeeDashboardRepository as repo } from '../../repositories/employee/employee.dashboard.repository.js';
import { shiftRosterService } from './employee.shiftRoster.service.js';
import { rotationAssignService } from './employee.rotationAssign.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** Which dashboard a person gets: the scope of their dashboard permission decides. */
export type DashboardView = 'company' | 'team' | 'personal';

const TOP_SLICES = 12;
const monthKey = (d: string) => d.slice(0, 7);
const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
const monthLabel = (key: string) => MONTH.format(new Date(`${key}-01T00:00:00Z`));

/** The last `n` months up to the current one, oldest first, as 'YYYY-MM'. */
function lastMonths(date: string, n: number) {
  const out: string[] = [];
  let y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
  for (let i = 0; i < n; i += 1) {
    out.unshift(`${y}-${String(m).padStart(2, '0')}`);
    m -= 1;
    if (m < 1) { m = 12; y -= 1; }
  }
  return out;
}

/** Keeps the biggest slices; the rest are added up as "Other" so a donut stays readable. */
const topSlices = (rows: { name: string; value: number }[]) => (rows.length <= TOP_SLICES ? rows
  : [...rows.slice(0, TOP_SLICES - 1), { name: 'Other', value: rows.slice(TOP_SLICES - 1).reduce((n, r) => n + r.value, 0) }]);

/** Employee → Dashboard. Company (everyone), Team (the viewer's reports) or Personal (the viewer only), each with the cards the viewer may open. */
export const employeeDashboardService = {
  async get(access: ResolvedAccess) {
    const ctx = accessService.require(access, P.dashboard.view);
    const view: DashboardView = ctx.scope === 'all' ? 'company' : ctx.scope === 'own' ? 'personal' : 'team';
    const date = today();
    const pending = await repo.pending(ctx, access.employeeId);
    const mine = view === 'personal';
    const can = (key: string) => accessService.can(access, key);

    // Request cards: only those the viewer may open; wording follows the view.
    const cards = [
      can(P.documentRequest.view) && { key: 'document_requests', label: mine ? 'My Document Requests' : 'Document Requests', value: pending.documents, hint: mine ? 'Waiting for your upload' : 'Not yet received', to: '/employee/requests?tab=document' },
      can(P.workTypeRequest.view) && { key: 'work_type_requests', label: mine ? 'My Work Type Requests' : 'Work Type Requests', value: pending.workTypes, hint: 'Pending approval', to: '/employee/requests?tab=work-type' },
      can(P.shiftRequest.view) && { key: 'shift_requests', label: mine ? 'My Shift Requests' : 'Shift Requests', value: pending.shifts, hint: 'Pending approval', to: '/employee/requests?tab=shift-request' },
      can(P.shiftRequest.view) && { key: 'shift_allocations', label: mine ? 'Swaps Waiting for You' : 'Shift Allocation Requests', value: mine ? pending.swapsToAnswer : pending.swaps, hint: mine ? 'Colleagues asking you to swap' : 'Pending approval', to: '/employee/requests?tab=shift-inbox' },
    ].filter(Boolean);

    const expiring = await repo.expiringDocuments(ctx, date, addDays(date, 60), 8);
    const expiringDocuments = {
      total: expiring.total,
      rows: expiring.rows.map((r) => ({ ...r, days_left: Math.round((new Date(`${r.expiry_date}T00:00:00Z`).getTime() - new Date(`${date}T00:00:00Z`).getTime()) / 86_400_000) })),
    };

    if (mine) {
      // Personal: my week, my shift and work type rotations.
      const weekEnd = addDays(date, 6);
      const [week, shiftRot, workRot] = await Promise.all([
        can(P.shiftRoster.view) ? shiftRosterService.list(access, { date_from: date, date_to: weekEnd, page: 1, per_page: 1 }) : null,
        can(P.rotatingShift.view) ? rotationAssignService.list('shift', access, { status: 'active', sort: 'created', order: 'desc' }) : [],
        can(P.rotatingWorkType.view) ? rotationAssignService.list('work_type', access, { status: 'active', sort: 'created', order: 'desc' }) : [],
      ]);
      const row = week?.rows.find((r) => r.employee.id === access.employeeId) ?? week?.rows[0];
      return {
        view, date, cards, expiring_documents: expiringDocuments,
        me: {
          week: row ? row.cells.map((c) => ({ date: c.date, shift_name: c.shift_name, off: c.off, source: c.source, start_time: c.start_time, end_time: c.end_time })) : [],
          shift_rotation: shiftRot.find((r) => r.employee.id === access.employeeId) ?? null,
          work_type_rotation: workRot.find((r) => r.employee.id === access.employeeId) ?? null,
        },
      };
    }

    const sixMonths = lastMonths(date, 6);
    const [workTypes, shifts, departments, perManager, jobs, movement, headcount, joined] = await Promise.all([
      repo.distribution(ctx, 'work_types', 'work_type_id'), repo.distribution(ctx, 'shifts', 'shift_id'), repo.distribution(ctx, 'departments', 'department_id'),
      repo.perManager(ctx), repo.jobPositions(ctx), repo.movement(ctx, `${sixMonths[0]}-01`), repo.headcount(ctx), repo.newEmployees(ctx, addDays(date, -30), 6),
    ]);

    // Hire vs Turnover: overall by month, and per department over the six months.
    const monthly = sixMonths.map((m) => ({
      month: m, label: monthLabel(m),
      hires: movement.filter((r) => monthKey(r.month) === m).reduce((n, r) => n + r.hires, 0),
      leavers: movement.filter((r) => monthKey(r.month) === m).reduce((n, r) => n + r.leavers, 0),
    }));
    const byDepartment = [...new Set(movement.map((r) => r.department))].map((department) => ({
      department, hires: movement.filter((r) => r.department === department).reduce((n, r) => n + r.hires, 0),
      leavers: movement.filter((r) => r.department === department).reduce((n, r) => n + r.leavers, 0),
    })).sort((a, b) => b.hires + b.leavers - (a.hires + a.leavers)).slice(0, 8);
    const leavers = monthly.reduce((n, m) => n + m.leavers, 0);
    // Leavers as a share of everyone who worked here during the period.
    const rate = headcount + leavers ? Math.round((leavers / (headcount + leavers)) * 1000) / 10 : 0;

    // Job positions per department: the biggest departments, their biggest positions, the rest as "Other".
    const deptTotals = new Map<string, number>();
    for (const r of jobs) deptTotals.set(r.department, (deptTotals.get(r.department) ?? 0) + r.value);
    const topDepts = [...deptTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([d]) => d);
    const posTotals = new Map<string, number>();
    for (const r of jobs.filter((x) => topDepts.includes(x.department))) posTotals.set(r.position, (posTotals.get(r.position) ?? 0) + r.value);
    const topPositions = [...posTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p]) => p);
    const hasOther = [...posTotals.keys()].some((p) => !topPositions.includes(p));
    const jobPositions = {
      positions: [...topPositions, ...(hasOther ? ['Other'] : [])],
      rows: topDepts.map((department) => {
        const rec: Record<string, string | number> = { department };
        for (const r of jobs.filter((x) => x.department === department)) {
          const key = topPositions.includes(r.position) ? r.position : 'Other';
          rec[key] = ((rec[key] as number | undefined) ?? 0) + r.value;
        }
        return rec;
      }),
    };

    // Headcount by job position, each bar stacked by department (the team dashboard's chart; `jobs` is already limited to the viewer's scope).
    const posAll = new Map<string, number>();
    for (const r of jobs) posAll.set(r.position, (posAll.get(r.position) ?? 0) + r.value);
    const topPos = [...posAll.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([p]) => p);
    const positionHeadcount = {
      departments: [...deptTotals.entries()].sort((a, b) => b[1] - a[1]).map(([d]) => d),
      rows: topPos.map((position) => {
        const rec: Record<string, string | number> = { position };
        for (const r of jobs.filter((x) => x.position === position)) rec[r.department] = ((rec[r.department] as number | undefined) ?? 0) + r.value;
        return rec;
      }),
    };

    return {
      view, date, cards,
      total_employees: headcount,
      charts: {
        work_types: topSlices(workTypes), shifts: topSlices(shifts), departments: topSlices(departments), per_manager: perManager,
        turnover: { rate, months: monthly, by_department: byDepartment },
        job_positions: jobPositions, position_headcount: positionHeadcount,
      },
      new_employees: joined, expiring_documents: expiringDocuments,
    };
  },
};
