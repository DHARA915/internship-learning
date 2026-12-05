import { Router } from 'express';
import { P } from '../../constants/permissions.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { faqController as c } from '../../controllers/employee/employee.faq.controller.js';
import { faqCategoryQuerySchema, faqQuerySchema, faqTagQuerySchema } from '../../validators/employee/employee.faq.validator.js';

/** /api/faq — Employee → Policies & Discipline → FAQ. */
export const faqRouter = Router();

faqRouter.get('/categories', authorize(P.faq.view), validateQuery(faqCategoryQuerySchema), c.categories);
faqRouter.post('/categories', authorize(P.faq.create), c.createCategory);
faqRouter.get('/categories/:id', authorize(P.faq.view), c.category);
faqRouter.put('/categories/:id', authorize(P.faq.edit), c.updateCategory);
faqRouter.delete('/categories/:id', authorize(P.faq.delete), c.removeCategory);
faqRouter.get('/categories/:id/faqs', authorize(P.faq.view), validateQuery(faqQuerySchema), c.categoryFaqs);

faqRouter.get('/faqs', authorize(P.faq.view), validateQuery(faqQuerySchema), c.faqs);
faqRouter.post('/faqs', authorize(P.faq.create), c.createFaq);
faqRouter.put('/faqs/:id', authorize(P.faq.edit), c.updateFaq);
faqRouter.delete('/faqs/:id', authorize(P.faq.delete), c.removeFaq);

faqRouter.get('/tags', authorize(P.faq.view), validateQuery(faqTagQuerySchema), c.tags);
faqRouter.post('/tags', authorize(P.faq.create, P.faq.edit), c.createTag);
faqRouter.put('/tags/:id', authorize(P.faq.edit), c.updateTag);
faqRouter.delete('/tags/:id', authorize(P.faq.delete), c.removeTag);

faqRouter.get('/templates', authorize(P.faq.create), c.templates);
faqRouter.post('/templates/load', authorize(P.faq.create), c.loadTemplates);
