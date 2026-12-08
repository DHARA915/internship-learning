/** One CSV cell: quotes when needed and blocks spreadsheet formulas (=, @, +, -). */
export const csvCell = (v: unknown) => {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (/^[=@\t\r]/.test(s) || /^[+-](?![\d\s()-]+$)/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Header + rows → CSV text with a BOM (so Excel reads UTF-8). */
export function toCsv<T>(columns: [string, (row: T) => unknown][], rows: T[]): string {
  const lines = [columns.map((column) => column[0]).join(','), ...rows.map((row) => columns.map((column) => csvCell(column[1](row))).join(','))];
  return '﻿' + lines.join('\r\n');
}
