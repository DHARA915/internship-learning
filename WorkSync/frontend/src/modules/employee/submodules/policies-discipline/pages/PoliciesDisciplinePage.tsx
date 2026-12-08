import { useMemo } from 'react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { usePermission } from '@/hooks/auth/usePermission';
import { TabbedCard } from '@/components/common/TabbedCard';
import { POLICY_TABS, type PolicyTab } from '../constants/policiesDiscipline.tabs';
import { TabPlaceholder } from '../components/TabPlaceholder';
import { PoliciesTab } from '../components/policies/PoliciesTab';
import { FaqTab } from '../components/faq/FaqTab';
import { DisciplinaryActionsTab } from '../components/disciplinary/DisciplinaryActionsTab';

/** Employee → Policies & Discipline: Policies, FAQ, Disciplinary Actions and Penalty tabs (each shown with its view permission). */
export default function PoliciesDisciplinePage() {
  useDocumentTitle('Policies & Discipline');
  const { can } = usePermission();
  const tabs = useMemo(() => POLICY_TABS.filter((tab) => can(tab.permission)), [can]);

  return (
    <TabbedCard<PolicyTab> title="Policies & Discipline" tabs={tabs} label="Policies and discipline">
      {(tab) => {
        const config = POLICY_TABS.find((currentTab) => currentTab.value === tab)!;
        if (tab === 'policies') return <PoliciesTab tab={config} />;
        if (tab === 'faq') return <FaqTab tab={config} />;
        if (tab === 'disciplinary-actions') return <DisciplinaryActionsTab tab={config} />;
        return <TabPlaceholder tab={config} />;
      }}
    </TabbedCard>
  );
}
