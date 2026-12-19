import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { payslipService } from '../../services/payroll/payroll.payslip.service.js';
import type { GenerateInput, PayslipListQuery } from '../../validators/payroll/payroll.payslip.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

const WHAT = 'Payslip';

/** HTTP layer for /api/payroll/payslips. */
export const payslipController = {
  async list(req: Request, res: Response) { res.json(await payslipService.list(await loadAccess(req), res.locals.query as PayslipListQuery)); },
  async get(req: Request, res: Response) { res.json(await payslipService.get(await loadAccess(req), idParam(req, WHAT))); },
  async preview(req: Request, res: Response) { res.json({ rows: await payslipService.preview(await loadAccess(req), req.body as GenerateInput) }); },
  async generate(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await payslipService.generate(await actor(req), req.body as GenerateInput)); },
  async eligible(req: Request, res: Response) { res.json({ rows: await payslipService.eligible(await loadAccess(req), (res.locals.query as { month: string }).month) }); },
  async confirm(req: Request, res: Response) { res.json(await payslipService.confirm(await actor(req), (req.body as { ids: number[] }).ids)); },
  async makeDraft(req: Request, res: Response) { res.json(await payslipService.makeDraft(await actor(req), (req.body as { ids: number[] }).ids)); },
  async markPaid(req: Request, res: Response) { const body = req.body as { ids: number[]; paid_on: string }; res.json(await payslipService.markPaid(await actor(req), body.ids, body.paid_on)); },
  async remove(req: Request, res: Response) { res.json(await payslipService.remove(await actor(req), (req.body as { ids: number[] }).ids)); },
  async pdf(req: Request, res: Response) {
    const { filename, buffer } = await payslipService.pdf(await loadAccess(req), idParam(req, WHAT));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  },
};
