import { useMemo } from 'react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { usePermission } from '@/hooks/auth/usePermission';
import { TabbedCard } from '@/components/common/TabbedCard';
import { POLICY_TABS, type PolicyTab } from '../constants/policiesDiscipline.tabs';
import { TabPlaceholder } from '../components/TabPlaceholder';
import { PoliciesTab } from '../components/policies/PoliciesTab';

/** Employee → Policies & Discipline: Policies, FAQ, Disciplinary Actions and Penalty tabs (each shown with its view permission). */
export default function PoliciesDisciplinePage() {
  useDocumentTitle('Policies & Discipline');
  const { can } = usePermission();
  const tabs = useMemo(() => POLICY_TABS.filter((t) => can(t.permission)), [can]);

  return (
    <TabbedCard<PolicyTab> title="Policies & Discipline" tabs={tabs} label="Policies and discipline">
      {(tab) => {
        const config = POLICY_TABS.find((t) => t.value === tab)!;
        return tab === 'policies' ? <PoliciesTab tab={config} /> : <TabPlaceholder tab={config} />;
      }}
    </TabbedCard>
  );
}
