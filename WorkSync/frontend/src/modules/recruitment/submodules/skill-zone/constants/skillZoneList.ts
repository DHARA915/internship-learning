import type { RecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import type { NameBody, NameParams, NameRow } from '../../../shared/lookup.types';
import { skillZoneService } from '../services/skillZone.service';

/** The Skill Zone list: its name in the query keys and its API calls. */
export const skillZoneList: RecruitmentList<NameRow, NameBody, NameParams> = { name: 'skill-zones', api: skillZoneService };
