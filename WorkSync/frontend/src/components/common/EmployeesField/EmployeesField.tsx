import { useState } from 'react';
import { Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldWrapper, FormField } from '@/components/common/form-field';
import { AvatarStack } from './AvatarStack';
import { EmployeePickerDialog, type PickerEmployee } from './EmployeePickerDialog';
import { employeeLabel } from './employeeLabel';

interface EmployeesFieldProps {
  id: string;
  name?: string;
  label?: string;
  required?: boolean;
  error?: string;
  /** The employees this form may choose from (already limited to the user's scope), with the work info the picker filters on. */
  employees: PickerEmployee[];
  /** Chosen employee ids, as strings (what the multiselect stores). */
  value: string[];
  onChange: (ids: string[]) => void;
  /** Wrapper class, e.g. `sm:col-span-2`. */
  className?: string;
  helperText?: string;
  /** Shown but not changeable (for example when editing a record that belongs to one employee). */
  disabled?: boolean;
}

/**
 * THE way to choose several employees in a form (Horilla's "Take An Action"): a searchable multiselect, and next to it the Filter button that opens the
 * employee picker (name or badge, work info, joining date, tick or select all), with the chosen people shown as an avatar stack underneath.
 * Use it whenever a form needs more than one employee; never a bare multiselect.
 */
export function EmployeesField({ id, name = 'employee_ids', label = 'Employees', required, error, employees, value, onChange, className, helperText, disabled }: EmployeesFieldProps) {
  const [picking, setPicking] = useState(false);
  const options = employees.map((employee) => ({ value: String(employee.id), label: employeeLabel(employee) }));
  const chosen = employees.filter((employee) => value.includes(String(employee.id)));
  return (
    <>
      <FieldWrapper id={id} label={label} required={required} error={error} helperText={helperText} className={className}>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <FormField type="multiselect" name={name} id={id} aria-label={label} placeholder="Search employees" showError={false} disabled={disabled} options={options} value={value} onChange={onChange} error={error} />
          </div>
          <Button type="button" variant="outlinePrimary" size="sm" className="h-9 shrink-0" disabled={disabled} onClick={() => setPicking(true)}>
            <Filter className="size-3.5" /> Filter
          </Button>
        </div>
        {chosen.length > 0 && <div className="mt-2"><AvatarStack people={chosen} max={5} /></div>}
      </FieldWrapper>
      <EmployeePickerDialog open={picking} onOpenChange={setPicking} employees={employees} value={value.map(Number)} onAdd={(ids) => onChange(ids.map(String))} />
    </>
  );
}
