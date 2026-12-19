import { Router } from 'express';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate, validateQuery } from '../../middlewares/validate.js';
import { payslipController as controller } from '../../controllers/payroll/payroll.payslip.controller.js';
import { eligibleQuery, generateBody, markPaidBody, payslipIdsBody, payslipListQuery } from '../../validators/payroll/payroll.payslip.validator.js';

const keys = PERMISSION_KEYS.payslip;

/** /api/payroll/payslips (Payroll → Payslips). Fixed paths come before /:id; the service re-checks scope and the HR ladder. */
export const payslipRouter = Router();
payslipRouter.get('/', authorize(keys.view), validateQuery(payslipListQuery), controller.list);
payslipRouter.get('/eligible', authorize(keys.create), validateQuery(eligibleQuery), controller.eligible);
payslipRouter.post('/preview', authorize(keys.create), validate(generateBody), controller.preview);
payslipRouter.post('/generate', authorize(keys.create), validate(generateBody), controller.generate);
payslipRouter.post('/confirm', authorize(keys.approve), validate(payslipIdsBody), controller.confirm);
payslipRouter.post('/make-draft', authorize(keys.approve), validate(payslipIdsBody), controller.makeDraft);
payslipRouter.post('/mark-paid', authorize(keys.approve), validate(markPaidBody), controller.markPaid);
payslipRouter.post('/bulk-delete', authorize(keys.delete), validate(payslipIdsBody), controller.remove);
payslipRouter.get('/:id', authorize(keys.view), controller.get);
payslipRouter.get('/:id/pdf', authorize(keys.export), controller.pdf);
