/**
 * Serial numbers of an asset's items. HR types the first serial and a quantity:
 *  - a start that ends in digits is counted up and keeps its padding: LAP-001 x 3 → LAP-001, LAP-002, LAP-003 (LAP-9 x 3 → LAP-9, LAP-10, LAP-11);
 *  - a start with no number gets 1, 2, 3 ... added: LAP x 3 → LAP1, LAP2, LAP3.
 */
const TRAILING_NUMBER = /^(.*?)(\d+)$/;

/** The prefix, first number and padding width a start serial counts from. */
function parse(start: string): { prefix: string; first: number; width: number } {
  const match = TRAILING_NUMBER.exec(start);
  if (!match) return { prefix: start, first: 1, width: 1 };
  return { prefix: match[1]!, first: Number(match[2]), width: match[2]!.length };
}

const numbered = (prefix: string, value: number, width: number) => `${prefix}${String(value).padStart(width, '0')}`;

/** The serial numbers of `quantity` items counted from `start`. */
export function serialSeries(start: string, quantity: number): string[] {
  const { prefix, first, width } = parse(start.trim());
  return Array.from({ length: quantity }, (_, index) => numbered(prefix, first + index, width));
}

/** The next serial of the series `sample` belongs to, given every serial that already exists (the one after the highest number with the same prefix). */
export function nextSerial(sample: string, existing: string[]): string {
  const { prefix, first, width } = parse(sample.trim());
  const lowerPrefix = prefix.toLowerCase();
  let highest = TRAILING_NUMBER.test(sample.trim()) ? first : 0;
  for (const serial of existing) {
    const match = TRAILING_NUMBER.exec(serial);
    if (match && match[1]!.toLowerCase() === lowerPrefix) highest = Math.max(highest, Number(match[2]));
  }
  return numbered(prefix, highest + 1, width);
}
