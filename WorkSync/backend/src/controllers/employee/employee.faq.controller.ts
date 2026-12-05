import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { faqService as service } from '../../services/employee/employee.faq.service.js';
import type { FaqQuery, FaqTagQuery } from '../../validators/employee/employee.faq.validator.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });

/** HTTP layer for /api/faq. */
export const faqController = {
  async categories(req: Request, res: Response) {
    res.json({ data: await service.categories(await loadAccess(req), (res.locals.query as { search?: string }).search) });
  },
  async category(req: Request, res: Response) {
    res.json(await service.category(await loadAccess(req), idParam(req)));
  },
  async createCategory(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.createCategory(await actor(req), req.body));
  },
  async updateCategory(req: Request, res: Response) {
    res.json(await service.updateCategory(await actor(req), idParam(req), req.body));
  },
  async removeCategory(req: Request, res: Response) {
    res.json(await service.removeCategory(await actor(req), idParam(req)));
  },
  async categoryFaqs(req: Request, res: Response) {
    res.json({ data: await service.faqs(await loadAccess(req), { ...(res.locals.query as FaqQuery), categoryId: idParam(req) }) });
  },
  async faqs(req: Request, res: Response) {
    res.json({ data: await service.faqs(await loadAccess(req), res.locals.query as FaqQuery) });
  },
  async createFaq(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.createFaq(await actor(req), req.body));
  },
  async updateFaq(req: Request, res: Response) {
    res.json(await service.updateFaq(await actor(req), idParam(req), req.body));
  },
  async removeFaq(req: Request, res: Response) {
    res.json(await service.removeFaq(await actor(req), idParam(req)));
  },
  async tags(req: Request, res: Response) {
    res.json({ data: await service.tags(await loadAccess(req), res.locals.query as FaqTagQuery) });
  },
  async createTag(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.createTag(await actor(req), req.body));
  },
  async updateTag(req: Request, res: Response) {
    res.json(await service.updateTag(await actor(req), idParam(req), req.body));
  },
  async removeTag(req: Request, res: Response) {
    res.json(await service.removeTag(await actor(req), idParam(req)));
  },
  async templates(req: Request, res: Response) {
    res.json({ data: await service.templates(await loadAccess(req)) });
  },
  async loadTemplates(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.loadTemplates(await actor(req), req.body));
  },
};
