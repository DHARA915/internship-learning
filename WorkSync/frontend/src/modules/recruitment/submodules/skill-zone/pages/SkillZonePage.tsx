import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { NameListPanel } from '../../../shared/NameListPanel';
import { skillZoneList } from '../constants/skillZoneList';

/** Recruitment → Skill Zone: named pools of candidates kept for later roles. HR executive creates and edits; HR manager and Admin also delete. */
export default function SkillZonePage() {
  useDocumentTitle('Skill Zone');
  const { can } = usePermission();
  return (
    <NameListPanel list={skillZoneList} can={{ create: can(P.skillZone.create), edit: can(P.skillZone.edit), delete: can(P.skillZone.delete) }}
      title="Skill Zone" noun="skill zone" plural="skill zones" withDescription columnsKey="recruitment.skill-zones"
      description="Pools of candidates worth keeping for later roles, such as designers or Java developers." />
  );
}
