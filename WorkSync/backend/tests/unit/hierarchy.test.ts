import { describe, expect, it } from 'vitest';
import { RANK, mayActOnRank, rankOfAccess, rankOfRoles } from '../../src/utils/hierarchy.js';

const role = (key: string, grantsAll = false) => ({ id: 1, key, name: key, grants_all: grantsAll });
const person = (employeeId: number | null, ...keys: string[]) => ({ all: false, employeeId, roles: keys.map((key) => role(key)) });
const admin = { all: true, employeeId: null, roles: [role('super_admin', true)] };

const employee = person(1, 'employee');
const reportingManager = person(2, 'employee', 'reporting_manager');
const hrExecutive = person(3, 'employee', 'hr_executive');
const hrManager = person(4, 'employee', 'hr_executive', 'hr_manager');

describe('the HR ladder', () => {
  it('ranks Super Admin above HR manager above HR executive above everyone else', () => {
    expect(rankOfAccess(admin)).toBe(RANK.superAdmin);
    expect(rankOfAccess(hrManager)).toBe(RANK.hrManager);
    expect(rankOfAccess(hrExecutive)).toBe(RANK.hrExecutive);
    expect(rankOfAccess(reportingManager)).toBe(RANK.member);
    expect(rankOfAccess(employee)).toBe(RANK.member);
  });

  it('counts a role that grants everything as Super Admin', () => {
    expect(rankOfRoles([role('custom', true)])).toBe(RANK.superAdmin);
  });
});

describe('who may act on whom', () => {
  it('lets the HR manager act on HR executives, managers and employees, but not on another HR manager or themselves', () => {
    expect(mayActOnRank(hrManager, 10, RANK.hrExecutive)).toBe(true);
    expect(mayActOnRank(hrManager, 11, RANK.member)).toBe(true);
    expect(mayActOnRank(hrManager, 12, RANK.hrManager)).toBe(false);
    expect(mayActOnRank(hrManager, 4, RANK.hrManager)).toBe(false);
  });

  it('lets an HR executive act on managers and employees only, never on another HR executive, the HR manager or themselves', () => {
    expect(mayActOnRank(hrExecutive, 11, RANK.member)).toBe(true);
    expect(mayActOnRank(hrExecutive, 10, RANK.hrExecutive)).toBe(false);
    expect(mayActOnRank(hrExecutive, 4, RANK.hrManager)).toBe(false);
    expect(mayActOnRank(hrExecutive, 3, RANK.hrExecutive)).toBe(false);
  });

  it('lets the Super Admin act on the HR manager, and on anyone', () => {
    expect(mayActOnRank(admin, 4, RANK.hrManager)).toBe(true);
    expect(mayActOnRank(admin, 3, RANK.hrExecutive)).toBe(true);
  });

  it('leaves a reporting manager to the permission scope (their direct reports) but never lets them act on themselves', () => {
    expect(mayActOnRank(reportingManager, 20, RANK.member)).toBe(true);
    expect(mayActOnRank(reportingManager, 21, RANK.hrExecutive)).toBe(true);
    expect(mayActOnRank(reportingManager, 2, RANK.member)).toBe(false);
  });

  it('never lets an employee act on themselves', () => {
    expect(mayActOnRank(employee, 1, RANK.member)).toBe(false);
  });
});
