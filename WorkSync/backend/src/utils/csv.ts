/** One CSV cell: quotes when needed and blocks spreadsheet formulas (=, @, +, -). */
export const csvCell = (value: unknown) => {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=@\t\r]/.test(text) || /^[+-](?![\d\s()-]+$)/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Header + rows → CSV text with a BOM (so Excel reads UTF-8). */
export function toCsv<T>(columns: [string, (row: T) => unknown][], rows: T[]): string {
  const lines = [columns.map((column) => column[0]).join(','), ...rows.map((row) => columns.map((column) => csvCell(column[1](row))).join(','))];
  return '﻿' + lines.join('\r\n');
}
