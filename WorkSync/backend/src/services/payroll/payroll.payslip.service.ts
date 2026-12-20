import { AppError } from '../../utils/AppError.js';
import { monthRange } from '../../utils/leaveCalendar.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { payslipRepository as repo } from '../../repositories/payroll/payroll.payslip.repository.js';
import { calculatePayslip, type PayslipDays } from './payroll.payslip.calculator.js';
import { buildPayslipPdf } from './payroll.payslip.pdf.js';
import { audit, payrollChanged } from './payroll.shared.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Paged } from '../../types/employee/employee.employees.types.js';
import type { EligibleEmployee, GenerateDays, GeneratePreviewRow, PayslipCan, PayslipDetail, PayslipListItem, PayslipListRow, PayslipStatus } from '../../types/payroll/payroll.payslip.types.js';
import type { GenerateInput, PayslipListQuery } from '../../validators/payroll/payroll.payslip.validator.js';
import type { Actor } from '../shared/service.helpers.js';

const keys = PERMISSION_KEYS.payslip;
const NOT_FOUND = 'This payslip no longer exists. Reload the list to see the current ones.';
const STATUS_LABEL: Record<PayslipStatus, string> = { draft: 'Draft', confirmed: 'Confirmed', paid: 'Paid' };
const today = () => new Date().toISOString().slice(0, 10);

/** The month of one employee as the preview shows it. */
const daysOf = (result: { days: PayslipDays; amounts: { paid_days: number } }): GenerateDays => ({
  present: result.days.present, absent: result.days.absent, paid_leave: result.days.paid_leave, unpaid_leave: result.days.unpaid_leave, week_off: result.days.week_off, holiday: result.days.holiday,
  working: result.days.employed_working, paid: result.amounts.paid_days, overtime_minutes: result.days.overtime_minutes,
});

/** What the viewer may do with one payslip: the permission, its status and the HR ladder (nobody decides their own pay). */
function canOf(access: ResolvedAccess, row: Pick<PayslipListItem, 'employee_id' | 'status'>): PayslipCan {
  const acts = accessService.mayActOn(access, row.employee_id);
  const approve = accessService.can(access, keys.approve) && acts;
  return {
    confirm: approve && row.status === 'draft', pay: approve && row.status === 'confirmed', make_draft: approve && row.status === 'confirmed',
    delete: accessService.can(access, keys.delete) && acts && row.status === 'draft',
    download: accessService.can(access, keys.export),
  };
}

/** The reach of one permission over these payslips' employees; 404 when none of the ids exist. */
async function reach(access: ResolvedAccess, key: string, ids: number[]) {
  const employeeIds = await repo.employeeIds(ids);
  if (!employeeIds.length) throw AppError.notFound(NOT_FOUND);
  await accessService.requireReach(access, key, employeeIds);
  return employeeIds;
}

/** "Mia Chen (EMP0007): reason" lines, for what a bulk action left alone. */
const skippedLine = (name: string, reason: string) => `${name}: ${reason}`;

/** Payroll → Payslips: one finished month of pay per employee, made as a draft, confirmed, then paid. */
export const payslipService = {
  async list(access: ResolvedAccess, query: PayslipListQuery): Promise<Paged<PayslipListRow>> {
    const { rows, total } = await repo.list(query, accessService.require(access, keys.view));
    await accessService.preloadRanks(rows.map((row) => row.employee_id));
    return { data: rows.map((row) => ({ ...row, can: canOf(access, row) })), total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number): Promise<PayslipDetail> {
    const ctx = accessService.require(access, keys.view);
    const row = await repo.findById(id);
    // Nobody sees their own draft (employee, manager or HR): it does not exist for them until it is confirmed.
    if (!row || (row.status === 'draft' && (ctx.scope === 'own' || row.employee_id === access.employeeId))) throw AppError.notFound(NOT_FOUND);
    await accessService.requireReach(access, keys.view, [row.employee_id]);
    await accessService.preloadRanks([row.employee_id]);
    return { ...(row as unknown as PayslipDetail), lines: await repo.linesOf(id), can: canOf(access, row) };
  },

  /**
   * The employees a payslip can be made for in a month: active, already joined, with an active, expired or terminated contract that covers some day of it, and
   * somebody the viewer may act on (`rows`). The Generate page offers only these, so a month never ends in "no contract" refusals. `drafts` are other people who
   * already have a draft for the month (kept so the preview accounts for every draft in the list, saying why one cannot be made again).
   */
  async eligible(access: ResolvedAccess, month: string): Promise<{ rows: EligibleEmployee[]; drafts: EligibleEmployee[] }> {
    const ctx = accessService.require(access, keys.create);
    const [people, holders] = await Promise.all([repo.eligible(month, ctx), repo.draftHolders(month, ctx)]);
    const allowed = await accessService.actableIds(access, [...people, ...holders].map((person) => person.id));
    const rows = people.filter((person) => allowed.has(person.id));
    const offered = new Set(rows.map((person) => person.id));
    // A draft whose employee is no longer offered (no covering contract any more, left the company ...) is still a draft in the list: it goes to the preview too, with the reason.
    return { rows, drafts: holders.filter((person) => allowed.has(person.id) && !offered.has(person.id)) };
  },

  /** What generating would do for each chosen employee, without saving anything. */
  async preview(access: ResolvedAccess, input: GenerateInput): Promise<GeneratePreviewRow[]> {
    await accessService.requireReach(access, keys.create, input.employee_ids);
    return (await this.plan(input)).rows;
  },

  /** Works out every chosen employee once: what would happen (rows) and the calculations to save (results). */
  async plan(input: GenerateInput) {
    const results = new Map<number, Extract<Awaited<ReturnType<typeof calculatePayslip>>, { ok: true }>>();
    const existing = new Map((await repo.existing(input.month, input.employee_ids)).map((row) => [row.employee_id, row]));
    const names = new Map((await repo.employeeNames(input.employee_ids)).map((person) => [person.id, person]));
    const rows: GeneratePreviewRow[] = [];
    for (const employeeId of input.employee_ids) {
      const person = names.get(employeeId);
      const base = { employee_id: employeeId, employee_name: person?.name ?? `#${employeeId}`, badge_id: person?.badge_id ?? null, gross: null, net: null, days: null };
      const found = existing.get(employeeId);
      const result = await calculatePayslip(employeeId, input.month);
      // A payslip already confirmed or paid is left alone, but its month is still shown: the amounts it was made with and the days as they stand.
      if (found && found.status !== 'draft') {
        rows.push({ ...base, outcome: 'skip', reason: `Already ${STATUS_LABEL[found.status].toLowerCase()}. Make it a draft first if it must be made again.`, gross: found.gross, net: found.net, days: result.ok ? daysOf(result) : (result.summary ?? null) });
        continue;
      }
      if (!result.ok) rows.push({ ...base, outcome: 'skip', reason: result.reason, days: result.summary ?? null });
      else { results.set(employeeId, result); rows.push({ ...base, outcome: found ? 'refresh' : 'create', reason: null, gross: result.amounts.gross, net: result.amounts.net, days: daysOf(result) }); }
    }
    return { rows, results };
  },

  /** Makes (or, for an existing draft, makes again) the payslips of a finished month. Everything that cannot be made is listed with why. */
  async generate(actor: Actor, input: GenerateInput) {
    await accessService.requireReach(actor.access, keys.create, input.employee_ids);
    await accessService.assertMayActOn(actor.access, input.employee_ids, 'make payslips for');
    const { rows: plan, results } = await this.plan(input);
    const period = monthRange(input.month);
    const existing = new Map((await repo.existing(input.month, input.employee_ids)).map((row) => [row.employee_id, row]));
    let created = 0; let refreshed = 0;
    const ids: number[] = [];
    const skipped: { employee_id: number; employee_name: string; reason: string }[] = [];
    for (const row of plan) {
      if (row.outcome === 'skip') { skipped.push({ employee_id: row.employee_id, employee_name: row.employee_name, reason: row.reason ?? '' }); continue; }
      const result = results.get(row.employee_id);
      if (!result) continue;
      const meta = await repo.snapshotMeta(row.employee_id, result.contract_id, result.structure_id);
      const draftId = existing.get(row.employee_id)?.id;
      try {
        const id = await repo.save(result, meta, period, actor.userId, draftId);
        await audit(actor, 'payslip', draftId ? 'refresh' : 'create', id, { month: input.month, employee_id: row.employee_id, net: result.amounts.net });
        ids.push(id);
        if (draftId) refreshed += 1; else created += 1;
      } catch {
        skipped.push({ employee_id: row.employee_id, employee_name: row.employee_name, reason: 'Someone changed this payslip while it was being made. Open the list and try again.' });
      }
    }
    if (created + refreshed) payrollChanged();
    return { created, refreshed, ids, skipped };
  },

  /** Draft → Confirmed. */
  confirm(actor: Actor, ids: number[]) { return this.move(actor, ids, ['draft'], 'confirmed', 'confirm'); },
  /** Confirmed → Draft (to correct it). */
  makeDraft(actor: Actor, ids: number[]) { return this.move(actor, ids, ['confirmed'], 'draft', 'make draft'); },

  /** Confirmed → Paid on a date that is not in the future and not before the month ended. */
  async markPaid(actor: Actor, ids: number[], paidOn: string) {
    const rows = await repo.statusesOf(ids);
    if (paidOn > today()) throw AppError.unprocessable('Please correct the highlighted fields', { paid_on: "The pay date can't be in the future. Enter the day the pay was given." });
    const periods = await Promise.all(ids.map((id) => repo.findById(id)));
    const tooEarly = periods.find((row) => row && row.status === 'confirmed' && paidOn < row.period_end);
    if (tooEarly) throw AppError.unprocessable('Please correct the highlighted fields', { paid_on: `Pay can't be dated before the month ended (${tooEarly.period_end}), the pay date of ${tooEarly.employee_name}'s payslip.` });
    return this.move(actor, rows.map((row) => row.id), ['confirmed'], 'paid', 'mark paid', paidOn);
  },

  /** The shared body of the status changes: needs the approve permission over every employee, skips what is in the wrong state and says why. */
  async move(actor: Actor, ids: number[], from: PayslipStatus[], to: PayslipStatus, what: string, paidOn?: string) {
    const employeeIds = await reach(actor.access, keys.approve, ids);
    await accessService.assertMayActOn(actor.access, employeeIds, `${what} the payslips of`);
    const rows = await repo.statusesOf(ids);
    const moved = await repo.setStatus(ids, from, to, actor.userId, paidOn);
    const skipped = rows.filter((row) => !moved.includes(row.id))
      .map((row) => skippedLine(row.employee_name, `is ${STATUS_LABEL[row.status].toLowerCase()}, not ${from.map((status) => STATUS_LABEL[status].toLowerCase()).join(' or ')}.`));
    for (const id of moved) await audit(actor, 'payslip', to === 'confirmed' ? 'confirm' : to === 'paid' ? 'pay' : 'make_draft', id, { to, paid_on: paidOn ?? null });
    if (moved.length) payrollChanged();
    return { done: moved.length, skipped };
  },

  /** Deletes drafts; a confirmed or paid payslip is kept (make it a draft first). */
  async remove(actor: Actor, ids: number[]) {
    const employeeIds = await reach(actor.access, keys.delete, ids);
    await accessService.assertMayActOn(actor.access, employeeIds, 'delete the payslips of');
    const rows = await repo.statusesOf(ids);
    const removed = await repo.removeDrafts(ids);
    const skipped = rows.filter((row) => !removed.includes(row.id))
      .map((row) => skippedLine(row.employee_name, `is ${STATUS_LABEL[row.status].toLowerCase()}. Only a draft can be deleted: make it a draft first.`));
    for (const id of removed) await audit(actor, 'payslip', 'delete', id, {});
    if (removed.length) payrollChanged();
    return { done: removed.length, skipped };
  },

  /** The payslip as a PDF (the same rows and totals as the page). */
  async pdf(access: ResolvedAccess, id: number): Promise<{ filename: string; buffer: Buffer }> {
    accessService.require(access, keys.export);
    const detail = await this.get(access, id);
    return { filename: `payslip-${detail.badge_id ?? detail.employee_id}-${detail.period_start.slice(0, 7)}.pdf`, buffer: await buildPayslipPdf(detail) };
  },
};
