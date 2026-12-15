import type { EmploymentType } from '../types/careers.types';

/** Same four values the Open Jobs form uses; kept local since the public careers page cannot import the authenticated recruitment module. */
export const EMPLOYMENT_TYPE_LABEL: Record<EmploymentType, string> = {
  full_time: 'Full-Time', part_time: 'Part-Time', contract: 'Contract', intern: 'Intern',
};

/** Same values as the authenticated Add Candidate form's gender field. */
export const GENDER_OPTIONS = ['Male', 'Female', 'Other'].map((gender) => ({ value: gender, label: gender }));
