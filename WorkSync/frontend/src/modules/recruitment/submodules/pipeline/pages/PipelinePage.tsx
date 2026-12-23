import { useEffect, useMemo } from 'react';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { FormField } from '@/components/common/form-field';
import { EmptyState } from '@/components/common/EmptyState';
import { DashboardHeader } from '@/components/common/dashboard';
import { PipelineBoard } from '../components/PipelineBoard';
import { usePipelineRecruitments } from '@/hooks/queries/recruitment/usePipeline';
import { useListValue } from '@/hooks/store/useListValue';

/**
 * /recruitment/pipeline: drag a candidate between a recruitment's stages. "own" is a stage manager (works only the stages they manage) or a recruitment
 * manager (works every stage of that recruitment): they hand candidates on and reject them. With "all" scope (HR), moving a candidate into "Hired" or
 * "Cancelled" is a hiring decision, gated by the separate `approve` permission.
 */
export default function PipelinePage() {
  useDocumentTitle('Recruitment Pipeline');
  useLiveRefresh(LIVE_TOPICS.recruitment, queryKeys.recruitment.all);
  const { can, scopeOf } = usePermission();
  const [recruitmentId, setRecruitmentId] = useListValue<number | null>('recruitment.pipeline', 'recruitment', null);
  const recruitments = usePipelineRecruitments();
  const rows = useMemo(() => recruitments.data ?? [], [recruitments.data]);

  useEffect(() => {
    // The recruitment the person had open is kept; when it is gone from the list (closed meanwhile) the first one is chosen.
    if (rows.length > 0 && (recruitmentId === null || !rows.some((recruitment) => recruitment.id === recruitmentId))) setRecruitmentId(rows[0]!.id);
  }, [recruitmentId, rows, setRecruitmentId]);

  const options = rows.map((recruitment) => ({ value: String(recruitment.id), label: `${recruitment.title} (${recruitment.open_job_title})` }));

  return (
    <div>
      <DashboardHeader title="Recruitment Pipeline" subtitle="Drag a candidate to move them to another stage." />
      {!recruitments.isPending && rows.length === 0 && <EmptyState title="No open recruitment has a pipeline for you to work right now." />}
      {rows.length > 0 && (
        <>
          <div className="mb-4 max-w-sm">
            <FormField type="select" name="recruitment" id="pipeline-recruitment" label="Recruitment" value={recruitmentId ? String(recruitmentId) : ''}
              options={options} clearable={false} onChange={(value) => setRecruitmentId(value ? Number(value) : null)} />
          </div>
          {recruitmentId !== null && (
            <PipelineBoard recruitmentId={recruitmentId} canEdit={can(P.recruitmentPipeline.edit)} canApprove={can(P.recruitmentPipeline.approve) || scopeOf(P.recruitmentPipeline.edit) === 'own'}
              canManageStages={can(P.recruitment.edit)} canDrag={scopeOf(P.recruitmentPipeline.edit) !== 'own'} />
          )}
        </>
      )}
    </div>
  );
}
