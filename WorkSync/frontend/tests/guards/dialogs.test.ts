import { describe, expect, it } from 'vitest';

const SOURCES = import.meta.glob<string>('../../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });

describe('one dialog for every decision: ActionDialog', () => {
  const files = Object.entries(SOURCES).filter(([path]) => !path.endsWith('/common/ActionDialog.tsx'));

  it('nobody builds their own confirmation on the alert-dialog primitive', () => {
    expect(files.filter(([, source]) => source.includes('@radix-ui/react-alert-dialog')).map(([path]) => path)).toEqual([]);
  });

  it('the old ConfirmDialog / RejectDialog names are gone (use ActionDialog, with `reason` when a reason is needed)', () => {
    expect(files.filter(([, source]) => /\b(ConfirmDialog|RejectDialog|DocumentRejectDialog)\b/.test(source)).map(([path]) => path)).toEqual([]);
  });
});
