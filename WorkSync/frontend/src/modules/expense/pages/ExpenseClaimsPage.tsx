import { useState, type ReactNode } from 'react';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

type View = 'mine' | 'approvals' | 'payments';
const TAB_LABEL: Record<View, string> = { mine: 'My Claims', approvals: 'Approvals', payments: 'Payments' };

export default function ExpenseClaimsPage() {
  const { can, employeeId } = usePermission();
  const views: View[] = [
    ...(can(P.myExpenseClaim.view) && employeeId !== null ? ['mine' as const] : []),
    ...(can(P.expenseApproval.view) ? ['approvals' as const] : []),
    ...(can(P.expensePayment.view) ? ['payments' as const] : []),
  ];
  const [chosen, setChosen] = useState<View>('mine');
  const view: View = views.includes(chosen) ? chosen : (views[0] ?? 'mine');
  if (!views.length) return null;

  const tabs: ReactNode = views.length > 1 && (
    <Tabs value={view} onValueChange={(next) => setChosen(next as View)} className="mb-3">
      <TabsList look="sub" aria-label="Expense claims view">
        {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  );
  // Each tab is a ListPage that receives `tabs` and renders it in its own `tabs` slot (see MyAssetsTab).
//   return view === 'mine' ? <MyClaimsTab tabs={tabs} /> : view === 'approvals' ? <ApprovalsTab tabs={tabs} /> : <PaymentsTab tabs={tabs} />;
}