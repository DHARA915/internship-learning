import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { NameListPanel } from '../../../shared/NameListPanel';
import { StageTemplatesPanel } from '../components/StageTemplatesPanel';
import { rejectionReasonList, sourceList } from '../constants/configLists';
import { useListValue } from '@/hooks/store/useListValue';

type ConfigTab = 'sources' | 'reasons' | 'stages';
const TABS: { value: ConfigTab; label: string }[] = [
  { value: 'sources', label: 'Sources' },
  { value: 'reasons', label: 'Rejection Reasons' },
  { value: 'stages', label: 'Stage Templates' },
];

/** Recruitment → Configuration: one tab per list (Sources, Rejection Reasons, Stage Templates). HR executive reads; HR manager and Admin create, edit and delete. */
export default function ConfigurationPage() {
  useDocumentTitle('Recruitment Configuration');
  const { can } = usePermission();
  const allowed = { create: can(P.recruitmentConfig.create), edit: can(P.recruitmentConfig.edit), delete: can(P.recruitmentConfig.delete) };
  const [tab, setTab] = useListValue<ConfigTab>('recruitment.configuration', 'tab', 'sources');

  return (
    <div className="grid gap-3 max-md:grid-cols-[minmax(0,1fr)]">
      <Tabs value={tab} onValueChange={(next) => setTab(next as ConfigTab)}>
        <TabsList look="box" aria-label="Recruitment configuration">
          {TABS.map((configTab) => <TabsTrigger key={configTab.value} value={configTab.value} look="box">{configTab.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {tab === 'sources' && (
        <NameListPanel embedded list={sourceList} can={allowed} title="Sources" noun="source" plural="sources" columnsKey="recruitment.sources"
          description="Where candidates come from (LinkedIn, referral, careers page). Choose one when you add a candidate." />
      )}
      {tab === 'reasons' && (
        <NameListPanel embedded list={rejectionReasonList} can={allowed} title="Rejection Reasons" noun="rejection reason" plural="rejection reasons" columnsKey="recruitment.rejection-reasons"
          description="The reasons offered when a candidate is rejected." />
      )}
      {tab === 'stages' && <StageTemplatesPanel can={allowed} />}
    </div>
  );
}
