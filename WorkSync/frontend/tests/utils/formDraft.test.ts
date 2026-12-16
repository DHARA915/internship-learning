import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllDrafts, clearDraft, readDraft, serializable, setDraftOwner, writeDraft } from '@/utils/formDraft';

const BASELINE = { name: '', tags: [] as string[], quantity: '1', password: '' };

beforeEach(() => setDraftOwner(null));

describe('form drafts', () => {
  it('keeps what was typed and gives it back, leaving out the fields a form lists in omit', () => {
    writeDraft('asset', BASELINE, { name: 'Laptop', tags: ['a'], quantity: '3', password: 'secret' }, ['password']);
    expect(readDraft('asset', BASELINE, ['password'])).toEqual({ name: 'Laptop', tags: ['a'], quantity: '3' });
    expect(window.sessionStorage.getItem('ws-draft:anon:asset')).not.toContain('secret');
  });

  it('keeps only the fields that were changed, so the rest keep following the form\'s own defaults', () => {
    writeDraft('asset', BASELINE, { name: 'Laptop', tags: [], quantity: '1', password: '' });
    expect(readDraft('asset', BASELINE)).toEqual({ name: 'Laptop' });
  });

  it('keeps no draft while the form is the same as an untouched one, and drops one when it is typed back to that', () => {
    writeDraft('asset', BASELINE, { ...BASELINE, name: 'x' });
    expect(readDraft('asset', BASELINE)).not.toBeNull();
    writeDraft('asset', BASELINE, { ...BASELINE });
    expect(readDraft('asset', BASELINE)).toBeNull();
  });

  it('never stores files or functions', () => {
    const stored = serializable({ name: 'x', resume: new File(['a'], 'cv.pdf'), onClick: () => undefined, skipped: undefined });
    expect(stored).toEqual({ name: 'x' });
  });

  it('a draft belongs to one person: another signed-in user does not see it', () => {
    setDraftOwner(5);
    writeDraft('asset', BASELINE, { ...BASELINE, name: 'mine' });
    setDraftOwner(6);
    expect(readDraft('asset', BASELINE)).toBeNull();
    setDraftOwner(5);
    expect(readDraft('asset', BASELINE)).toEqual({ name: 'mine' });
  });

  it('ignores a draft older than a day, and one from a form whose fields have since changed', () => {
    writeDraft('asset', BASELINE, { ...BASELINE, name: 'x' });
    expect(readDraft('asset', { ...BASELINE, extra: '' })).toBeNull();
    writeDraft('asset', BASELINE, { ...BASELINE, name: 'x' });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 25 * 60 * 60 * 1000);
    expect(readDraft('asset', BASELINE)).toBeNull();
    vi.useRealTimers();
  });

  it('only gives back fields of the same kind as the form now has', () => {
    window.sessionStorage.setItem('ws-draft:anon:asset', JSON.stringify({ v: 1, savedAt: Date.now(), fields: 'name,quantity,tags', values: { name: ['not a string'], quantity: '2', tags: 'not a list' } }));
    expect(readDraft('asset', { name: '', tags: [] as string[], quantity: '1' })).toEqual({ quantity: '2' });
  });

  it('clearDraft removes one draft and clearAllDrafts removes every draft of every user (signing out)', () => {
    writeDraft('a', BASELINE, { ...BASELINE, name: 'x' });
    setDraftOwner(9);
    writeDraft('b', BASELINE, { ...BASELINE, name: 'y' });
    clearDraft('b');
    expect(readDraft('b', BASELINE)).toBeNull();
    writeDraft('b', BASELINE, { ...BASELINE, name: 'y' });
    window.sessionStorage.setItem('unrelated', '1');
    clearAllDrafts();
    expect(window.sessionStorage.length).toBe(1);
    expect(window.sessionStorage.getItem('unrelated')).toBe('1');
  });

  it('survives a browser that blocks storage', () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => writeDraft('a', BASELINE, { ...BASELINE, name: 'x' })).not.toThrow();
    blocked.mockRestore();
  });
});
