import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { faqController as c } from '../../controllers/employee/employee.faq.controller.js';
import { faqCategoryQuerySchema, faqQuerySchema, faqTagQuerySchema } from '../../validators/employee/employee.faq.validator.js';

/** /api/faq — Employee → Policies & Discipline → FAQ. */
export const faqRouter = Router();

faqRouter.get('/categories', authorize(PERMISSION_KEYS.faq.view), validateQuery(faqCategoryQuerySchema), c.categories);
faqRouter.post('/categories', authorize(PERMISSION_KEYS.faq.create), c.createCategory);
faqRouter.get('/categories/:id', authorize(PERMISSION_KEYS.faq.view), c.category);
faqRouter.put('/categories/:id', authorize(PERMISSION_KEYS.faq.edit), c.updateCategory);
faqRouter.get('/categories/:id/usage', authorize(PERMISSION_KEYS.faq.delete), c.categoryUsage);
faqRouter.delete('/categories/:id', authorize(PERMISSION_KEYS.faq.delete), c.removeCategory);
faqRouter.get('/categories/:id/faqs', authorize(PERMISSION_KEYS.faq.view), validateQuery(faqQuerySchema), c.categoryFaqs);

faqRouter.get('/faqs', authorize(PERMISSION_KEYS.faq.view), validateQuery(faqQuerySchema), c.faqs);
faqRouter.post('/faqs', authorize(PERMISSION_KEYS.faq.create), c.createFaq);
faqRouter.put('/faqs/:id', authorize(PERMISSION_KEYS.faq.edit), c.updateFaq);
faqRouter.delete('/faqs/:id', authorize(PERMISSION_KEYS.faq.delete), c.removeFaq);

faqRouter.get('/tags', authorize(PERMISSION_KEYS.faq.view), validateQuery(faqTagQuerySchema), c.tags);
faqRouter.post('/tags', authorize(PERMISSION_KEYS.faq.create, PERMISSION_KEYS.faq.edit), c.createTag);
faqRouter.put('/tags/:id', authorize(PERMISSION_KEYS.faq.edit), c.updateTag);
faqRouter.get('/tags/:id/usage', authorize(PERMISSION_KEYS.faq.delete), c.tagUsage);
faqRouter.delete('/tags/:id', authorize(PERMISSION_KEYS.faq.delete), c.removeTag);

faqRouter.get('/templates', authorize(PERMISSION_KEYS.faq.create), c.templates);
faqRouter.post('/templates/load', authorize(PERMISSION_KEYS.faq.create), c.loadTemplates);
