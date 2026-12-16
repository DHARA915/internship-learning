import { Briefcase } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import type { Option } from '@/types/common.types';
import { formatDate } from '@/utils/date';
import type { Candidate } from '../types/candidate.types';
import { APPLIED_VIA_LABEL, APPLIED_VIA_OPTIONS, CANDIDATE_STATUS, CANDIDATE_STATUS_OPTIONS } from './candidate.status';

export const CANDIDATE_PRIMARY_COLUMN: DataTableColumn<Candidate> = { key: 'name', header: 'Candidate', sortKey: 'name', width: 200, text: (candidate) => candidate.name };

/** Columns of the Candidates list; the user can hide or reorder them with the column chooser. */
export const CANDIDATE_COLUMNS: DataTableColumn<Candidate>[] = [
  { key: 'email', header: 'Email', width: 200, text: (candidate) => candidate.email },
  { key: 'phone', header: 'Phone', width: 130, text: (candidate) => candidate.phone },
  { key: 'recruitment', header: 'Recruitment', width: 200, text: (candidate) => candidate.recruitment_title },
  { key: 'stage', header: 'Stage', width: 130, text: (candidate) => candidate.stage_name },
  { key: 'source', header: 'Source', width: 130, text: (candidate) => candidate.source_name ?? '-' },
  {
    key: 'applied_via', header: 'Applied Via', width: 130, text: (candidate) => APPLIED_VIA_LABEL[candidate.applied_via],
    cell: (candidate) => <Badge tone={candidate.applied_via === 'public' ? 'info' : 'neutral'}>{APPLIED_VIA_LABEL[candidate.applied_via]}</Badge>,
  },
  { key: 'applied_on', header: 'Applied On', width: 130, text: (candidate) => formatDate(candidate.created_at) },
  {
    key: 'status', header: 'Status', width: 140, text: (candidate) => CANDIDATE_STATUS[candidate.status].label,
    cell: (candidate) => <Badge tone={STATE_TONE[CANDIDATE_STATUS[candidate.status].state]}>{CANDIDATE_STATUS[candidate.status].label}</Badge>,
  },
  { key: 'gender', header: 'Gender', width: 110, text: (candidate) => candidate.gender ?? '-' },
  { key: 'dob', header: 'Date of Birth', width: 130, text: (candidate) => (candidate.dob ? formatDate(candidate.dob) : '-') },
  {
    key: 'portfolio', header: 'Portfolio', width: 150, text: (candidate) => candidate.portfolio_url ?? '-',
    cell: (candidate) => (candidate.portfolio_url
      ? <a href={candidate.portfolio_url} target="_blank" rel="noreferrer" className="text-primary hover:underline" onClick={(event) => event.stopPropagation()}>View</a>
      : '-'),
  },
  { key: 'address', header: 'Address', width: 220, text: (candidate) => [candidate.address, candidate.city, candidate.state, candidate.country, candidate.zip].filter(Boolean).join(', ') || '-' },
  { key: 'referred_by', header: 'Referred By', width: 160, text: (candidate) => candidate.referred_by_name ?? candidate.referral_name ?? '-' },
];

/** The Filter drawer of the Candidates list; recruitment and source lists come from the server. */
export const candidateFilterSections = (recruitments: Option[], sources: Option[]): FilterSection[] => [
  {
    title: 'Candidate', icon: <Briefcase className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'status', label: 'Status', type: 'select', options: CANDIDATE_STATUS_OPTIONS },
      { key: 'applied_via', label: 'Applied Via', type: 'select', options: APPLIED_VIA_OPTIONS },
      { key: 'recruitment_id', label: 'Recruitment', type: 'select', options: recruitments },
      { key: 'source_id', label: 'Source', type: 'select', options: sources },
    ],
  },
];
