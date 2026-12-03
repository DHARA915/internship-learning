import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError.js';
import { contractService } from '../../services/payroll/payroll.contract.service.js';
import type { ContractInput, ContractListQuery } from '../../validators/payroll/payroll.contract.validator.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw AppError.notFound('Contract not found');
  return id;
};

export const contractController = {
  async list(_req: Request, res: Response) {
    res.json(await contractService.list(res.locals.query as ContractListQuery));
  },
  async ids(_req: Request, res: Response) {
    res.json({ ids: await contractService.listIds(res.locals.query as ContractListQuery) });
  },
  async exportCsv(req: Request, res: Response) {
    const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0) : undefined;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="contracts.csv"');
    res.send(await contractService.exportCsv(res.locals.query as ContractListQuery, ids));
  },
  async setStatus(req: Request, res: Response) {
    res.json(await contractService.setStatus(idParam(req), (req.body as { contract_status: string }).contract_status));
  },
  async bulkRemove(req: Request, res: Response) {
    res.json(await contractService.remove((req.body as { ids: number[] }).ids));
  },
  async current(_req: Request, res: Response) {
    res.json(await contractService.current((res.locals.query as { employee_id: number }).employee_id));
  },
  async get(req: Request, res: Response) {
    res.json(await contractService.get(idParam(req)));
  },
  async create(req: Request, res: Response) {
    res.status(201).json(await contractService.create(req.body as ContractInput));
  },
  async update(req: Request, res: Response) {
    res.json(await contractService.update(idParam(req), req.body as ContractInput));
  },
  async remove(req: Request, res: Response) {
    res.json(await contractService.remove([idParam(req)]));
  },
  async uploadDocument(req: Request, res: Response) {
    res.json(await contractService.setDocument(idParam(req), req.file!));
  },
  async removeDocument(req: Request, res: Response) {
    res.json(await contractService.removeDocument(idParam(req)));
  },
};
