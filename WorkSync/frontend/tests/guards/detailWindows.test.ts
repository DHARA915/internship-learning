import { describe, expect, it } from 'vitest';

/**
 * A list row's details window is the common `RecordDetailDialog`, rendered by the page or tab that owns the list. No feature writes its own details window or wraps
 * the common one in a `*DetailDialog` component: the data (heading, facts, actions) comes from a helper in the submodule's `constants/` (`*.detail.tsx`), extra
 * content from a small body component given as children.
 */
const SOURCES = import.meta.glob<string>('../../src/**/*.tsx', { query: '?raw', import: 'default', eager: true });
const relative = (file: string) => file.replace('../../src/', '');
const sources = () => Object.keys(SOURCES).filter((file) => !/\.test\.tsx$/.test(file));

describe('details windows use RecordDetailDialog', () => {
  it('no feature has a *DetailDialog / *DetailsDialog / *ViewDialog component of its own', () => {
    const own = sources().map(relative).filter((file) => /(Detail|Details|View)Dialog\.tsx$/.test(file) && file !== 'components/common/RecordDetailDialog.tsx');
    expect(own).toEqual([]);
  });

  it('only pages and tabs render RecordDetailDialog: it is not wrapped in another component named after a dialog', () => {
    const wrappers = sources().filter((file) => /<RecordDetailDialog[\s>]/.test(SOURCES[file] ?? '') && /export function \w*(Detail|Details|View)Dialog\b/.test(SOURCES[file] ?? '')).map(relative);
    expect(wrappers).toEqual([]);
  });
});
