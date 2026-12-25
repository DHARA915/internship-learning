import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Expenses module base route: /expenses/*. */
export const expenseRoutes: RouteObject = {
  path: 'expenses',
  handle: { crumb: 'Expenses', to: '/expenses/claims' },
  children: [
    { index: true, element: <Navigate to="claims" replace /> },
    // Expenses → Expense Claims: /expenses/claims (My Claims, Approvals, Payments tabs; each tab needs its own permission).
    {
      path: 'claims',
      lazy: async () => ({ Component: (await import('./pages/ExpenseClaimsPage')).default }),
      handle: { crumb: 'Expense Claims', to: '/expenses/claims', permission: [P.myExpenseClaim.view, P.expenseApproval.view, P.expensePayment.view] },
    },
  ],
};