import { describe, expect, it } from 'vitest';
import { structureSchemaFor } from '@/modules/payroll/submodules/configuration/schemas/salaryStructure.schema';

const calcTypes: Record<string, 'fixed' | 'percent_of_basic'> = { '1': 'percent_of_basic', '2': 'fixed' };
const schema = structureSchemaFor((componentId) => calcTypes[componentId]);
const parse = (components: { component_id: string; value_override: string }[], name = 'Standard Employee') => schema.safeParse({ name, description: '', components });
const messageAt = (result: ReturnType<typeof parse>, path: string) => result.error?.issues.find((issue) => issue.path.join('.') === path)?.message;

describe('salary structure schema', () => {
  it('accepts a structure with rows, overrides, or none at all', () => {
    expect(parse([]).success).toBe(true);
    expect(parse([{ component_id: '1', value_override: '' }, { component_id: '2', value_override: '350.50' }]).success).toBe(true);
  });

  it('asks for the name and for a component in every row', () => {
    expect(messageAt(parse([], '  '), 'name')).toBe('Enter the name');
    expect(messageAt(parse([{ component_id: '', value_override: '' }]), 'components.0.component_id')).toBe('Choose a component');
  });

  it('refuses the same component twice, under the second row', () => {
    expect(messageAt(parse([{ component_id: '1', value_override: '' }, { component_id: '1', value_override: '' }]), 'components.1.component_id')).toBe('This component is already in the structure.');
  });

  it('a percent override must be above 0 and at most 100, a fixed one only 0 or more, with at most 2 decimals', () => {
    expect(messageAt(parse([{ component_id: '1', value_override: '0' }]), 'components.0.value_override')).toBe('A percent must be above 0 and at most 100');
    expect(messageAt(parse([{ component_id: '1', value_override: '101' }]), 'components.0.value_override')).toBe('A percent must be above 0 and at most 100');
    expect(parse([{ component_id: '2', value_override: '0' }]).success).toBe(true);
    expect(messageAt(parse([{ component_id: '2', value_override: '-4' }]), 'components.0.value_override')).toBe('The value cannot be negative');
    expect(messageAt(parse([{ component_id: '2', value_override: '1.234' }]), 'components.0.value_override')).toBe('Use at most 2 decimals');
  });
});
