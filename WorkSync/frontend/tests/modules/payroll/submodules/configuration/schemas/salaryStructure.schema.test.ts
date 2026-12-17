import { describe, expect, it } from 'vitest';
import { salaryStructureSchema } from '@/modules/payroll/submodules/configuration/schemas/salaryStructure.schema';

const messageAt = (input: object, field: string) => salaryStructureSchema.safeParse(input).error?.issues.find((issue) => issue.path[0] === field)?.message;

describe('salary structure schema', () => {
  it('accepts a structure with components, or none at all', () => {
    expect(salaryStructureSchema.safeParse({ name: 'Standard Employee', component_ids: [], is_active: true, description: '' }).success).toBe(true);
    expect(salaryStructureSchema.safeParse({ name: 'Standard Employee', component_ids: ['1', '3'], is_active: false, description: 'Everyone' }).success).toBe(true);
  });

  it('asks for the name and limits its length and the description', () => {
    expect(messageAt({ name: '  ', component_ids: [], is_active: true, description: '' }, 'name')).toBe('Enter the name');
    expect(messageAt({ name: 'x'.repeat(101), component_ids: [], is_active: true, description: '' }, 'name')).toBe('Use at most 100 characters');
    expect(messageAt({ name: 'A', component_ids: [], is_active: true, description: 'x'.repeat(256) }, 'description')).toBe('Use at most 255 characters');
  });
});
