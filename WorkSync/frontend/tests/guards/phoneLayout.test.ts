import { describe, expect, it } from 'vitest';

/**
 * A phone (below Tailwind's `md`, 768px) is too narrow for a column that stays while the others scroll: the locked columns cover the data. So a cell is pinned to
 * the left or right only from a tablet up (`md:sticky md:left-0`), never on every screen (`sticky left-0`). Staying at the top (`sticky top-0`) is fine everywhere.
 */
const SOURCES = import.meta.glob<string>('../../src/**/*.tsx', { query: '?raw', import: 'default', eager: true });
const relative = (file: string) => file.replace('../../src/', '');
const classLists = (code: string) => [...code.matchAll(/(["'`])((?:(?!\1)[^\n])*\bsticky\b(?:(?!\1)[^\n])*)\1/g)].map((match) => (match[2] ?? '').split(/\s+/));

describe('phones', () => {
  it('no table column is pinned to the left or right on a phone', () => {
    const offenders = Object.entries(SOURCES)
      .filter(([, code]) => classLists(code).some((classes) => classes.includes('sticky') && classes.some((name) => /^(left|right)-/.test(name))))
      .map(([file]) => relative(file));
    expect(offenders).toEqual([]);
  });
});
