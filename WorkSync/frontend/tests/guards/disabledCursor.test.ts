import { describe, expect, it } from 'vitest';

const SOURCES = import.meta.glob<string>('../../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });

describe('a disabled control looks the same everywhere: the plain arrow cursor', () => {
  it('nobody gives a disabled control the not-allowed cursor by hand (the common components and globals.css own it)', () => {
    expect(Object.entries(SOURCES).filter(([, source]) => source.includes('cursor-not-allowed')).map(([path]) => path)).toEqual([]);
  });
});
