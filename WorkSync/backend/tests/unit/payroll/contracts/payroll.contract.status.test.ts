import { describe, expect, it } from 'vitest';
import { isEnded, lockedMessage, transitionProblem } from '../../../../src/constants/contract.js';

describe('contract status rules', () => {
  it('Expired and Terminated are ended; Draft and Active are not', () => {
    expect(['expired', 'terminated'].every(isEnded)).toBe(true);
    expect(['draft', 'active'].some(isEnded)).toBe(false);
  });

  it('an ended contract never changes status', () => {
    for (const from of ['expired', 'terminated']) for (const to of ['draft', 'active', 'expired', 'terminated']) {
      if (from !== to) expect(transitionProblem(from, to, false)).toMatch(/ended contract can't change status/);
    }
  });

  it('Draft goes to Active but cannot end before it started', () => {
    expect(transitionProblem('draft', 'active', false)).toBeNull();
    expect(transitionProblem('draft', 'expired', false)).toBe('A Draft contract has not started, so it can\'t be Expired. Make it Active first.');
    expect(transitionProblem('draft', 'terminated', false)).toMatch(/Make it Active first/);
  });

  it('Active ends as Expired or Terminated, and goes back to Draft only while it has no payslips', () => {
    expect(transitionProblem('active', 'expired', true)).toBeNull();
    expect(transitionProblem('active', 'terminated', true)).toBeNull();
    expect(transitionProblem('active', 'draft', false)).toBeNull();
    expect(transitionProblem('active', 'draft', true)).toMatch(/Payslips were already made/);
  });

  it('staying on the same status is always fine', () => {
    expect(transitionProblem('active', 'active', true)).toBeNull();
    expect(transitionProblem('draft', 'draft', false)).toBeNull();
  });

  it('the locked message names the contract and says what to do', () => {
    expect(lockedMessage('Mia — Standard', 'terminated')).toBe(`"Mia — Standard" is Terminated, so it can't be changed any more: its payslips were made from it and stay as they are. Create a new contract instead.`);
  });
});
