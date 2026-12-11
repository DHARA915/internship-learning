import { describe, expect, it } from 'vitest';
import { assetSchema, type AssetValues } from '@/modules/assets/submodules/assets/schemas/asset.schema';

const TODAY = '2026-12-11';
const VALID: AssetValues = { name: 'Dell Latitude 5440', serial_start: 'LAP-001', quantity: '10', purchase_date: '2026-12-01', cost_per_item: '950', category_id: '1', batch_id: '2', warranty_expiry: '2029-12-01', description: '' };
const problems = (mode: 'create' | 'edit', patch: Partial<AssetValues>) => {
  const result = assetSchema(mode, TODAY).safeParse({ ...VALID, ...patch });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
};

describe('asset form rules', () => {
  it('accepts a complete asset, with or without a warranty', () => {
    expect(problems('create', {})).toEqual({});
    expect(problems('create', { warranty_expiry: '' })).toEqual({});
  });

  it('says what is missing under each field', () => {
    expect(problems('create', { name: ' ', serial_start: '', purchase_date: '', cost_per_item: '', category_id: '', batch_id: '' })).toEqual({
      name: 'Enter the asset name', serial_start: 'Enter the first serial number', purchase_date: 'Enter the purchase date', cost_per_item: 'Enter the cost of one item',
      category_id: 'Choose a category', batch_id: 'Choose a batch',
    });
  });

  it('quantity is a whole number from 1 to 500', () => {
    expect(problems('create', { quantity: '' }).quantity).toBe('Enter how many items to create (a whole number)');
    expect(problems('create', { quantity: '2.5' }).quantity).toBe('Enter how many items to create (a whole number)');
    expect(problems('create', { quantity: '0' }).quantity).toBe('Create at least 1 item');
    expect(problems('create', { quantity: '501' }).quantity).toBe('Create at most 500 items at once');
  });

  it('refuses a future purchase date, a negative or over-precise cost, and a warranty before the purchase', () => {
    expect(problems('create', { purchase_date: '2026-12-12' }).purchase_date).toBe('The purchase date cannot be in the future');
    expect(problems('create', { cost_per_item: '-1' }).cost_per_item).toBe('The cost cannot be negative');
    expect(problems('create', { cost_per_item: '9.999' }).cost_per_item).toBe('Use at most 2 decimals');
    expect(problems('create', { warranty_expiry: '2026-11-30' }).warranty_expiry).toBe('The warranty cannot end before the purchase date');
  });

  it('editing does not ask for the serial series or the quantity', () => {
    expect(problems('edit', { serial_start: '', quantity: '' })).toEqual({});
  });
});
