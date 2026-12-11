import { formatDate } from '@/utils/date';

/** What the "Your shift" / "Your work type" badge says: "Your shift: Night Shift", and during a temporary change "… · till 13 Dec, then Night Shift". */
export function currentValueText(label: string, value: string | null, till: string | null, backTo: string | null): string {
  const temporary = till ? ` · till ${formatDate(till)}${backTo ? `, then ${backTo}` : ''}` : '';
  return `${label}: ${value ?? 'Not assigned'}${temporary}`;
}
