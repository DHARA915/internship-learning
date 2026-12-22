import { describe, expect, it } from 'vitest';
import { assetStock, attendanceToday, attendanceTrend, jobPositions, waitingRequests } from '@/modules/dashboard/utils/dashboardData';
import { byMonth, chartMoney, daysLeftLabel, monthLabel, plural } from '@/modules/dashboard/utils/dashboardFormat';
import { headlineCards } from '@/modules/dashboard/utils/headlineCards';
import type { MainDashboard } from '@/modules/dashboard/types/mainDashboard.types';
import { company, personal, team } from '../fixture';

const cardsOf = (data: MainDashboard) => Object.fromEntries(headlineCards(data).map((card) => [card.label, [card.value, card.hint]]));

describe('Main Dashboard numbers', () => {
  it('the attendance trend always has 14 days, with zeros on the days nobody came', () => {
    const trend = attendanceTrend(company.attendance!);
    expect(trend).toHaveLength(14);
    expect(trend[0]).toEqual({ day: '9', on_time: 24, late: 3, hours: 10 });
    expect(trend[1]).toEqual({ day: '10', on_time: 0, late: 0, hours: 0 });
    expect(trend[13]).toEqual({ day: '22', on_time: 17, late: 3, hours: 7.6 });
  });

  it('today adds up to the headcount even when someone on leave checked in anyway', () => {
    const today = attendanceToday(company.attendance!);
    expect(today.map((part) => [part.name, part.value])).toEqual([['Late', 3], ['On Time', 17], ['Not Checked In', 5], ['On Leave', 3]]);
    expect(today.reduce((sum, part) => sum + part.value, 0)).toBe(28);
  });

  it('asset states add up to the stock, and people per position are summed over departments', () => {
    expect(assetStock(company.assets!.stock!).reduce((sum, part) => sum + part.value, 0)).toBe(45);
    expect(jobPositions(company.employee.charts!.position_headcount)).toEqual([{ name: 'Developer', value: 5 }, { name: 'QA', value: 1 }]);
  });

  it('waiting requests: most first, empty ones left out, documents never (they wait for the employee, not for a decision)', () => {
    expect(waitingRequests(company).map((row) => [row.label, row.count])).toEqual([
      ['Leave Requests', 16], ['Attendance Requests', 14], ['Shift Requests', 3], ['Asset Requests', 2], ['Shift Swap Requests', 2], ['Asset Returns', 1],
    ]);
  });

  it('a manager is not told to decide asset requests, and an employee sees their own requests on their own pages', () => {
    expect(waitingRequests(team).map((row) => row.key)).not.toContain('assets');
    expect(waitingRequests(personal).map((row) => [row.key, row.count, row.to])).toEqual([
      ['shift_requests', 3, '/employee/requests?tab=shift-request'], ['leave', 2, '/leave/my-leave-requests'], ['overtime', 1, '/attendance/attendance-requests?kind=overtime'], ['assets', 1, '/assets/request-allocation'],
    ]);
  });

  it('headline cards of the company: pay without a currency sign and with the month it belongs to', () => {
    expect(cardsOf(company)).toEqual({
      'Total Employees': [29, '1 joined in 30 days'], 'Present Today': ['20 / 28', '3 late · 5 not checked in'], 'On Leave Today': [1, '1 starting this week'], 'Waiting for a Decision': [38, 'Requests in every module'],
      'Assets in Use': ['3 / 45', '34 available'], 'Net Pay': ['59,282', '29 payslips · Nov 2026'], 'Open Jobs': [3, '53 applications this month'], 'Active Projects': [4, '1 overdue task'],
    });
  });

  it('headline cards of a team and of an employee: their own pay, their own words', () => {
    expect(cardsOf(team)).toMatchObject({ 'Team Members': [8, 'Including you'], 'Team Assets': [3, 'Held by 2 people'], 'My Latest Payslip': ['2,217', 'Nov 2026'], 'Project Tasks': [59, '9 done · 1 overdue'] });
    expect(cardsOf(personal)).toEqual({
      'Hours This Month': ['104h', '1 late day'], 'Leave Balance': [16, 'Days available · 16 taken'], 'My Requests Waiting': [7, 'Not decided yet'], 'My Assets': [1, 'With you now'], 'My Latest Payslip': ['2,217', 'Nov 2026'], 'My Tasks': [12, '2 done · 8 overdue'],
    });
  });

  it('a module the viewer may not open has no card, and no payslip yet is a dash', () => {
    const labels = Object.keys(cardsOf({ ...personal, attendance: null, leave: null, assets: null, project: null, payroll: { ...personal.payroll!, own: { ...personal.payroll!.own!, latest: null } } }));
    expect(labels).toEqual(['My Requests Waiting', 'My Latest Payslip']);
    expect(cardsOf({ ...personal, payroll: { ...personal.payroll!, own: { ...personal.payroll!.own!, latest: null } } })['My Latest Payslip']).toEqual(['—', 'No payslip yet']);
  });

  it('formats: twelve months, thousands only for big amounts, days left, plurals', () => {
    expect(byMonth([{ month: 2, days: 5 }], { days: 0 }).slice(0, 3)).toEqual([{ month: 'Jan', days: 0 }, { month: 'Feb', days: 5 }, { month: 'Mar', days: 0 }]);
    expect(chartMoney([105_000]).scale(59_282.4)).toBe(59.3);
    expect(chartMoney([105_000]).note).toBe(' · in thousands');
    expect(chartMoney([2217.4]).scale(2217.4)).toBe(2217);
    expect(chartMoney([]).note).toBe('');
    expect(['2026-12-22', '2026-12-23', '2027-01-01'].map((date) => daysLeftLabel('2026-12-22', date))).toEqual(['Today', 'Tomorrow', 'In 10 days']);
    expect(daysLeftLabel('2026-12-22', '2026-12-21')).toBe('Today'); // a holiday that has already started
    expect([monthLabel('2026-11'), plural(1, 'day'), plural(0.5, 'day'), plural(2, 'person', 'people')]).toEqual(['Nov 2026', '1 day', '0.5 days', '2 people']);
  });
});
