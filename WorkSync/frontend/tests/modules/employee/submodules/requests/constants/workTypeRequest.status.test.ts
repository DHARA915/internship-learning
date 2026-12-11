import { describe, expect, it } from 'vitest';
import { workTypeStatusBadge } from '@/modules/employee/submodules/requests/constants/workTypeRequest.status';

describe('workTypeStatusBadge', () => {
  it("uses Horilla's work type labels with the shared Badge tones", () => {
    expect(workTypeStatusBadge({ status: 'requested', expired: false })).toMatchObject({ label: 'Requested', tone: 'warning' });
    expect(workTypeStatusBadge({ status: 'approved', expired: false })).toMatchObject({ label: 'Approved', tone: 'success' });
    expect(workTypeStatusBadge({ status: 'canceled', expired: false })).toMatchObject({ label: 'Rejected', tone: 'danger' });
  });

  it('shows Expired for a request closed by the hourly job', () => {
    expect(workTypeStatusBadge({ status: 'canceled', expired: true })).toMatchObject({ label: 'Expired', tone: 'neutral' });
  });
});
