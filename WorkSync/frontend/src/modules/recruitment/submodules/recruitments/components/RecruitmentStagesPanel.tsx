import { useState } from 'react';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useRecruitmentStages } from '@/hooks/queries/recruitment/useRecruitments';
import type { DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { Badge } from '@/components/ui/badge';
import { STAGE_TYPE_LABEL } from '../../configuration/constants/stageTypes';
import type { RecruitmentStage } from '../types/recruitment.types';

const SEQUENCE_COLUMN: DataTableColumn<RecruitmentStage> = { key: 'sequence', header: 'Order', width: 80, text: (stage) => String(stage.sequence) };
const NAME_COLUMN: DataTableColumn<RecruitmentStage> = { key: 'name', header: 'Stage Name', width: 200, text: (stage) => stage.name };
const TYPE_COLUMN: DataTableColumn<RecruitmentStage> = {
  key: 'stage_type', header: 'Type', width: 140, text: (stage) => STAGE_TYPE_LABEL[stage.stage_type], cell: (stage) => <Badge tone="info">{STAGE_TYPE_LABEL[stage.stage_type]}</Badge>,
};

/**
 * The pipeline stages of one recruitment, in order, to read. Adding, editing, ordering and removing stages is done in the recruitment's own form (Edit), together with
 * the rest of the recruitment. A row opens that stage's details, with its managers.
 */
export function RecruitmentStagesPanel({ recruitmentId }: { recruitmentId: number }) {
  const stages = useRecruitmentStages(recruitmentId);
  const [viewing, setViewing] = useState<number | null>(null);
  const employees = usePickerEmployees(P.recruitment.view);
  const rows = stages.data ?? [];
  const viewed = rows.find((stage) => stage.id === viewing);
  const managerNames = (stage: RecruitmentStage) => employees.filter((employee) => stage.manager_ids.includes(employee.id)).map((employee) => employee.name).join(', ')
    || (stage.manager_ids.length ? `${stage.manager_ids.length} chosen` : 'None');

  return (
    <ListPage<RecruitmentStage>
      title="Pipeline Stages" embedded
      summary={<h3 className="mb-2 text-sm font-semibold">Pipeline Stages ({rows.length})</h3>}
      rows={rows} loading={stages.isPending} error={stages.isError ? (stages.error as Error) : null} onRetry={() => void stages.refetch()}
      primaryColumn={SEQUENCE_COLUMN} columns={[NAME_COLUMN, TYPE_COLUMN]} onRowClick={(stage) => setViewing(stage.id)}
      emptyTitle="This recruitment has no stages yet."
    >
      {viewed && (
        <RecordDetailDialog title={viewed.name} onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)} layout="inline"
          facts={[...factsFromColumns([SEQUENCE_COLUMN, NAME_COLUMN, TYPE_COLUMN], viewed), { label: 'Stage Managers', value: managerNames(viewed), wide: true }]} />
      )}
    </ListPage>
  );
}
