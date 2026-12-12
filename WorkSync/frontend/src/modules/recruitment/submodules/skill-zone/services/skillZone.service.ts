import { endpoints } from '@/services/http/endpoints';
import { lookupApi } from '../../../shared/lookupApi';
import type { NameBody, NameParams, NameRow } from '../../../shared/lookup.types';

/** Recruitment → Skill Zone. */
export const skillZoneService = lookupApi<NameRow, NameBody, NameParams>(endpoints.recruitment.skillZones);
