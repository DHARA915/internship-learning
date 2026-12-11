import { describe, expect, it } from 'vitest';
import { documentStatus, documentStatusBadge, formatOf, statusParams } from '@/modules/employee/submodules/requests/constants/documentRequest.status';

describe('document request status', () => {
  it('shows a pending document as No Document until a file is uploaded, then Submitted', () => {
    expect(documentStatus({ status: 'requested', file_url: null })).toBe('none');
    expect(documentStatus({ status: 'requested', file_url: '/uploads/x.pdf' })).toBe('submitted');
    expect(documentStatus({ status: 'approved', file_url: '/uploads/x.pdf' })).toBe('approved');
    expect(documentStatusBadge({ status: 'rejected', file_url: '/u', reject_reason: 'Blurry' })).toMatchObject({ label: 'Rejected', tone: 'danger', hint: 'Blurry' });
  });

  it('maps the shown status to the list filter', () => {
    expect(statusParams('none')).toEqual({ status: 'requested', submitted: 'false' });
    expect(statusParams('submitted')).toEqual({ status: 'requested', submitted: 'true' });
    expect(statusParams('rejected')).toEqual({ status: 'rejected' });
    expect(statusParams(undefined)).toEqual({});
  });

  it('knows the file types of each format', () => {
    expect(Object.keys(formatOf('pdf').types)).toEqual(['application/pdf']);
    expect(formatOf('any').accept).toContain('.txt');
  });
});
