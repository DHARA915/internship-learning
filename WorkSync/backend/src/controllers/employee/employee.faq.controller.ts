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
  /** Lists FAQ categories. */
  async categories(req: Request, res: Response) {
    res.json({ data: await service.categories(await loadAccess(req), (res.locals.query as { search?: string }).search) });
  },
  /** Fetches one FAQ category by id. */
  async category(req: Request, res: Response) {
    res.json(await service.category(await loadAccess(req), idParam(req)));
  },
  /** Creates an FAQ category. */
  async createCategory(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.createCategory(await actor(req), req.body));
  },
  /** Renames/edits an FAQ category. */
  async updateCategory(req: Request, res: Response) {
    res.json(await service.updateCategory(await actor(req), idParam(req), req.body));
  },
  /** Deletes an FAQ category and its FAQs. */
  async removeCategory(req: Request, res: Response) {
    res.json(await service.removeCategory(await actor(req), idParam(req)));
  },
  /** What deleting an FAQ category would affect, for the delete-confirmation dialog. */
  async categoryUsage(req: Request, res: Response) {
    res.json(await service.categoryUsage(await loadAccess(req), idParam(req)));
  },
  /** Lists FAQs of one category. */
  async categoryFaqs(req: Request, res: Response) {
    res.json({ data: await service.faqs(await loadAccess(req), { ...(res.locals.query as FaqQuery), categoryId: idParam(req) }) });
  },
  /** Lists FAQs, optionally filtered by category, search text or tags. */
  async faqs(req: Request, res: Response) {
    res.json({ data: await service.faqs(await loadAccess(req), res.locals.query as FaqQuery) });
  },
  /** Creates an FAQ with its tags. */
  async createFaq(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.createFaq(await actor(req), req.body));
  },
  /** Edits an FAQ and its tags. */
  async updateFaq(req: Request, res: Response) {
    res.json(await service.updateFaq(await actor(req), idParam(req), req.body));
  },
  /** Deletes an FAQ. */
  async removeFaq(req: Request, res: Response) {
    res.json(await service.removeFaq(await actor(req), idParam(req)));
  },
  /** Lists FAQ tags. */
  async tags(req: Request, res: Response) {
    res.json({ data: await service.tags(await loadAccess(req), res.locals.query as FaqTagQuery) });
  },
  /** Creates a new FAQ tag. */
  async createTag(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.createTag(await actor(req), req.body));
  },
  /** Renames/recolours a tag. */
  async updateTag(req: Request, res: Response) {
    res.json(await service.updateTag(await actor(req), idParam(req), req.body));
  },
  /** Deletes a tag; it comes off the FAQs that had it. */
  async removeTag(req: Request, res: Response) {
    res.json(await service.removeTag(await actor(req), idParam(req)));
  },
  /** What deleting a tag would affect, for the delete-confirmation dialog. */
  async tagUsage(req: Request, res: Response) {
    res.json(await service.tagUsage(await loadAccess(req), idParam(req)));
  },
  /** Lists the prewritten FAQ templates, each marked when already in use. */
  async templates(req: Request, res: Response) {
    res.json({ data: await service.templates(await loadAccess(req)) });
  },
  /** Loads the chosen templates into categories/tags/FAQs, skipping duplicates. */
  async loadTemplates(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.loadTemplates(await actor(req), req.body));
  },
};
