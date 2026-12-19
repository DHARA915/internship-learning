import { describe, expect, it } from 'vitest';
import { isEnded, statusChangeMessage, statusChoices } from '@/modules/payroll/submodules/contracts/constants/contract.status';

describe('contract status rules', () => {
  it('Expired and Terminated are ended; Draft and Active are not', () => {
    expect(isEnded('expired') && isEnded('terminated')).toBe(true);
    expect(isEnded('draft') || isEnded('active')).toBe(false);
  });

  it('offers only the moves the server allows', () => {
    expect(statusChoices('draft')).toEqual(['draft', 'active']);
    expect(statusChoices('active')).toEqual(['active', 'draft', 'expired', 'terminated']);
    expect(statusChoices('terminated')).toEqual(['terminated']);
    expect(statusChoices('expired')).toEqual(['expired']);
  });

  it('says what a change does before it is made', () => {
    expect(statusChangeMessage('Mia — Standard', 'active')).toMatch(/Make "Mia — Standard" Active\? It counts for pay/);
    expect(statusChangeMessage('Mia — Standard', 'terminated')).toMatch(/can't be edited or changed again.*payslips stay as they are/);
    expect(statusChangeMessage('Mia — Standard', 'draft')).toMatch(/only possible while no payslip was made/);
  });
});
