// Fixed pick-list values for Employee Information fields.
export const PICKLISTS = {
  role: ['Admin', 'Team Incharge', 'Manager', 'Director', 'Team Member'],
  employment_type: ['Permanent', 'On Contract', 'Temporary', 'Trainee'],
  employee_status: ['Active', 'Terminated', 'Deceased', 'Resigned'],
  source_of_hire: ['Direct', 'Referral', 'Web', 'Newspaper', 'Advertisement'],
  gender: ['Male', 'Female', 'Other'],
  marital_status: ['Single', 'Married'],
  relationship: ['Spouse', 'Child', 'Father', 'Mother', 'Brother', 'Sister', 'Other'],
} as const satisfies Record<string, readonly string[]>;

export type PicklistKey = keyof typeof PICKLISTS;
