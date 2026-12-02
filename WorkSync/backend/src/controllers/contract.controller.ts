import type { Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';
import { contractService } from '../services/contract.service.js';
import type { ContractInput } from '../validators/contract.validator.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw AppError.notFound('Contract not found');
  return id;
};

export const contractController = {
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
    await contractService.remove(idParam(req));
    res.status(204).end();
  },
  async uploadDocument(req: Request, res: Response) {
    res.json(await contractService.setDocument(idParam(req), req.file!));
  },
  async removeDocument(req: Request, res: Response) {
    res.json(await contractService.removeDocument(idParam(req)));
  },
};
