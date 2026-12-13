import { z } from 'zod';

const isBlank = (value: string) => value.trim() === '';

/**
 * An asset as the form holds it: numbers are typed text (they become numbers on save). The same rules the server applies, so a mistake is shown
 * under its field before anything is sent. When editing, the serial series and quantity are not part of the form (items are managed one by one).
 */
export const assetSchema = (mode: 'create' | 'edit', today: string) => z.object({
  name: z.string().trim().min(1, 'Enter the asset name').max(150, 'Use at most 150 characters'),
  serial_start: z.string().trim().max(60, 'Use at most 60 characters'),
  quantity: z.string(),
  purchase_date: z.string(),
  cost_per_item: z.string(),
  category_id: z.string().min(1, 'Choose a category'),
  batch_id: z.string().min(1, 'Choose a batch'),
  warranty_expiry: z.string(),
  description: z.string().max(1000, 'Use at most 1000 characters'),
}).superRefine((value, context) => {
  const problem = (path: keyof AssetValues, message: string) => context.addIssue({ code: 'custom', path: [path], message });
  if (mode === 'create') {
    if (isBlank(value.serial_start)) problem('serial_start', 'Enter the first serial number');
    const quantity = Number(value.quantity);
    if (isBlank(value.quantity) || !Number.isInteger(quantity)) problem('quantity', 'Enter how many items to create (a whole number)');
    else if (quantity < 1) problem('quantity', 'Create at least 1 item');
    else if (quantity > 500) problem('quantity', 'Create at most 500 items at once');
  }
  if (isBlank(value.purchase_date)) problem('purchase_date', 'Enter the purchase date');
  else if (value.purchase_date > today) problem('purchase_date', 'The purchase date cannot be in the future');
  const cost = Number(value.cost_per_item);
  if (isBlank(value.cost_per_item) || Number.isNaN(cost)) problem('cost_per_item', 'Enter the cost of one item');
  else if (cost < 0) problem('cost_per_item', 'The cost cannot be negative');
  else if (Math.round(cost * 100) / 100 !== cost) problem('cost_per_item', 'Use at most 2 decimals');
  if (!isBlank(value.warranty_expiry) && !isBlank(value.purchase_date) && value.warranty_expiry < value.purchase_date) problem('warranty_expiry', 'The warranty cannot end before the purchase date');
});

export interface AssetValues {
  name: string; serial_start: string; quantity: string; purchase_date: string; cost_per_item: string; category_id: string; batch_id: string; warranty_expiry: string; description: string;
}

/** Update one item of an asset: its serial number and whether it can be given out. */
export const assetItemSchema = z.object({
  serial_no: z.string().trim().min(1, 'Serial Number is required'),
  status: z.enum(['available', 'damaged', 'lost']),
});
export type AssetItemValues = z.infer<typeof assetItemSchema>;
