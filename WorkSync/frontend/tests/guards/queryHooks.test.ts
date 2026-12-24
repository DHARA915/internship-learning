import { describe, expect, it } from 'vitest';

/**
 * Every hook that loads or changes server data (React Query) lives in `src/hooks/queries/<module>`, with its cache keys in `queryKeys.ts`: never in a module, a
 * page or a component. A module's own `hooks/` folder is for screen behaviour only (a form, a confirmation, a list's state).
 */
const SOURCES = import.meta.glob<string>('../../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });
const relative = (file: string) => file.replace('../../src/', '');
/** Loads nothing itself: it refreshes whatever key it is given when a live message arrives, for every module. */
const SHARED_HELPERS = ['hooks/common/useLiveRefresh.ts'];
const outsideFolder = () => Object.entries(SOURCES).filter(([file]) => !relative(file).startsWith('hooks/queries/') && !SHARED_HELPERS.includes(relative(file)));

describe('data hooks', () => {
  it('React Query hooks are only used in hooks/queries', () => {
    const offenders = outsideFolder().filter(([, code]) => /\buse(Query|Queries|InfiniteQuery|SuspenseQuery|Mutation|QueryClient)\s*(<[^(]*>)?\(/.test(code)).map(([file]) => relative(file));
    expect(offenders).toEqual([]);
  });

  it('every cache key comes from queryKeys.ts', () => {
    const offenders = Object.entries(SOURCES).filter(([file, code]) => relative(file) !== 'hooks/queries/queryKeys.ts' && /\bqueryKey:\s*\[(?!\.\.\.queryKeys\.)/.test(code)).map(([file]) => relative(file));
    expect(offenders).toEqual([]);
  });
});
