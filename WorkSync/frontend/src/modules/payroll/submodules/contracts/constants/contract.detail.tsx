import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { paths } from '@/routes/paths';
import { formatDate } from '@/utils/date';
import { LEAVE_BASE_OPTIONS, LEAVE_DIVISOR_OPTIONS, WAGE_TYPE_OPTIONS } from './contract.options';
import { formatWage } from './contract.status';
import type { ContractDetail } from '../types/contract.types';

export const optionLabel = (list: readonly { value: string; label: string }[], value: string | null) => list.find((option) => option.value === value)?.label ?? value;
const yesNo = (enabled: boolean) => (enabled ? 'Yes' : 'No');

/** The Terms tab of a contract's details window: one fact per line, only the loss-of-pay inputs that apply. */
export function contractFacts(data: ContractDetail): { label: string; value: ReactNode; wide?: boolean }[] {
  const terms: [string, ReactNode][] = [
    ['Start date', formatDate(data.contract_start_date)], ['End date', formatDate(data.contract_end_date)],
    ['Wage type', optionLabel(WAGE_TYPE_OPTIONS, data.wage_type)],
    ...(data.wage_type === 'hourly' ? [['Hourly wage', formatWage(data.hourly_wage)]] as [string, ReactNode][] : [['Annual basic salary', formatWage(data.annual_basic)], ['Monthly basic salary', formatWage(data.wage)], ['Salary structure', data.salary_structure], ['Employer contributions in CTC', yesNo(data.employer_contributions)]] as [string, ReactNode][]),
    ['Department', data.department],
    ['Job position', data.job_position], ['Job role', data.job_role],
    ['Shift', data.shift], ['Work type', data.work_type],
    ...(data.wage_type === 'hourly' ? [] as [string, ReactNode][] : [['Deduct leave from basic pay', yesNo(data.deduct_leave_from_basic_pay)], ['Calculate daily leave amount', yesNo(data.calculate_daily_leave_amount)]] as [string, ReactNode][]),
    ...(data.wage_type === 'hourly' ? [] as [string, ReactNode][] : data.calculate_daily_leave_amount
      ? [['Daily leave amount from', optionLabel(LEAVE_BASE_OPTIONS, data.daily_leave_amount_base)], ['Daily leave amount divided by', optionLabel(LEAVE_DIVISOR_OPTIONS, data.daily_leave_amount_divisor)]] as [string, ReactNode][]
      : [['Deduction for one leave', formatWage(data.deduction_for_one_leave_amount)]] as [string, ReactNode][]),
    ['Document', data.contract_document ? <a href={data.contract_document} target="_blank" rel="noreferrer" className="text-primary hover:underline">View document</a> : null],
    ['Note', data.note],
  ];
  return terms.map(([label, value]) => ({ label, value, wide: label === 'Note' }));
}

/** The details window's heading: the employee (a link to their profile), their position and department. */
export const contractHeading = (data: ContractDetail) => ({
  avatar: { src: data.employee_photo_url, name: data.employee_name, size: 'md' as const, initials: false },
  title: (
    <Link to={paths.employee.view(data.employee_id)} className="inline-flex items-center gap-0.5 font-semibold text-foreground hover:text-primary">
      {data.employee_name}<ArrowUpRight className="size-3.5 text-primary" />
    </Link>
  ),
  subtitle: `${data.employee_job_position ?? 'None'} / ${data.employee_department ?? 'None'}`,
});
