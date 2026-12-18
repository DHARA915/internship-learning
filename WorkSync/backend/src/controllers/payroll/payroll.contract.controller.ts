import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError.js';
import { loadAccess as acc } from '../../middlewares/authorize.js';
import { contractService } from '../../services/payroll/payroll.contract.service.js';
import type { ContractInput, ContractListQuery } from '../../validators/payroll/payroll.contract.validator.js';

/** Reads the `:id` route param, 404-ing when it is not a positive integer. */
const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw AppError.notFound('Contract not found');
  return id;
};

/** HTTP layer for /api/payroll/contracts. */
export const contractController = {
  /** Lists contracts within the viewer's scope, filtered and paged. */
  async list(req: Request, res: Response) {
    res.json(await contractService.list(await acc(req), res.locals.query as ContractListQuery));
  },
  /** The matching contract ids only, for bulk-selection UI. */
  async ids(req: Request, res: Response) {
    res.json({ ids: await contractService.listIds(await acc(req), res.locals.query as ContractListQuery) });
  },
  /** Streams the filtered (or explicitly chosen) contracts as a CSV download. */
  async exportCsv(req: Request, res: Response) {
    const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').map(Number).filter((count) => Number.isInteger(count) && count > 0) : undefined;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="contracts.csv"');
    res.send(await contractService.exportCsv(await acc(req), res.locals.query as ContractListQuery, ids));
  },
  /** Inline status change from the contract list. */
  async setStatus(req: Request, res: Response) {
    res.json(await contractService.setStatus(await acc(req), idParam(req), (req.body as { contract_status: string }).contract_status));
  },
  /** Deletes many contracts at once, removing their stored documents too. */
  async bulkRemove(req: Request, res: Response) {
    res.json(await contractService.remove(await acc(req), (req.body as { ids: number[] }).ids));
  },
  /** Work information that pre-fills a new contract once an employee is picked. */
  async employeeDefaults(req: Request, res: Response) {
    res.json({ defaults: await contractService.employeeDefaults(await acc(req), (res.locals.query as { employee_id: number }).employee_id) });
  },

  /** The one active/current contract for an employee (used by other modules, e.g. payroll runs). */
  async current(req: Request, res: Response) {
    res.json(await contractService.current(await acc(req), (res.locals.query as { employee_id: number }).employee_id));
  },
  /** One contract's detail. */
  async get(req: Request, res: Response) {
    res.json(await contractService.get(await acc(req), idParam(req)));
  },
  /** Creates a contract for an employee; refuses to let someone create their own. */
  async create(req: Request, res: Response) {
    res.status(201).json(await contractService.create(await acc(req), req.body as ContractInput));
  },
  /** Updates a contract; refuses to let someone change their own. */
  async update(req: Request, res: Response) {
    res.json(await contractService.update(await acc(req), idParam(req), req.body as ContractInput));
  },
  /** Deletes one contract and its stored document, if any. */
  async remove(req: Request, res: Response) {
    res.json(await contractService.remove(await acc(req), [idParam(req)]));
  },
  /** Attaches an uploaded document to a contract, replacing and removing any earlier one. */
  async uploadDocument(req: Request, res: Response) {
    res.json(await contractService.setDocument(await acc(req), idParam(req), req.file!));
  },
  /** Detaches and deletes a contract's stored document. */
  async removeDocument(req: Request, res: Response) {
    res.json(await contractService.removeDocument(await acc(req), idParam(req)));
  },
};
