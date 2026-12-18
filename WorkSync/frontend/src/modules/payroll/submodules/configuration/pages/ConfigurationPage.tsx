import { useState } from 'react';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SalaryComponentsPanel } from '../components/SalaryComponentsPanel';
import { PayrollSettingsPanel } from '../components/PayrollSettingsPanel';
import { SalaryStructuresPanel } from '../components/SalaryStructuresPanel';

type ConfigTab = 'allowance' | 'deduction' | 'employer_contribution' | 'structure' | 'settings';

/** Payroll → Configuration: Allowances and Deductions (the building blocks) Salary Structures (bundles of them that contracts use) and Settings (company-wide payroll choices). A tab shows only to someone who may view it. */
export default function ConfigurationPage() {
  const { can } = usePermission();
  const tabs: { value: ConfigTab; label: string; allowed: boolean }[] = [
    { value: 'allowance', label: 'Allowances', allowed: can(P.salaryComponent.view) },
    { value: 'deduction', label: 'Deductions', allowed: can(P.salaryComponent.view) },
    { value: 'employer_contribution', label: 'Employer Contributions', allowed: can(P.salaryComponent.view) },
    { value: 'structure', label: 'Salary Structures', allowed: can(P.salaryStructure.view) },
    { value: 'settings', label: 'Settings', allowed: can(P.payrollSetting.view) },
  ];
  const shown = tabs.filter((tab) => tab.allowed);
  const [chosen, setChosen] = useState<ConfigTab>('allowance');
  const current = shown.some((tab) => tab.value === chosen) ? chosen : shown[0]?.value;

  const tabBar = (
    <Tabs value={current} onValueChange={(next) => setChosen(next as ConfigTab)} className="mb-4">
      <TabsList look="box" aria-label="Payroll configuration">
        {shown.map((tab) => <TabsTrigger key={tab.value} value={tab.value} look="box">{tab.label}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  );

  if (current === 'settings') return <PayrollSettingsPanel tabs={tabBar} />;
  if (current === 'structure') return <SalaryStructuresPanel tabs={tabBar} />;
  if (current) return <SalaryComponentsPanel key={current} kind={current} tabs={tabBar} />;
  return null;
}
