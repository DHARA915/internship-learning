import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { readDraft, setDraftOwner } from '@/utils/formDraft';

interface Values { name: string; notes: string; secret: string }
const EMPTY: Values = { name: '', notes: '', secret: '' };

let latest: ReturnType<typeof useDraftForm<Values>> | undefined;
function Probe({ draftKey, onMount }: { draftKey: string | null; onMount?: (api: ReturnType<typeof useDraftForm<Values>>) => void }) {
  const form = useDraftForm<Values>({ defaultValues: EMPTY }, { key: draftKey, omit: ['secret'] });
  latest = form;
  useEffect(() => { onMount?.(form); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form>
      <input aria-label="name" {...form.register('name')} />
      <input aria-label="notes" {...form.register('notes')} />
      <input aria-label="secret" {...form.register('secret')} />
    </form>
  );
}

beforeEach(() => { vi.useFakeTimers(); setDraftOwner(null); latest = undefined; });
afterEach(() => vi.useRealTimers());

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const settle = () => act(() => { vi.advanceTimersByTime(400); });

describe('useDraftForm', () => {
  it('remembers what was typed when the form is closed, and fills it back in silently when it opens again', () => {
    const first = render(<Probe draftKey="demo" />);
    type('name', 'Laptop'); type('notes', 'for the new hire');
    settle();
    first.unmount();
    render(<Probe draftKey="demo" />);
    expect(screen.getByLabelText('name')).toHaveValue('Laptop');
    expect(screen.getByLabelText('notes')).toHaveValue('for the new hire');
    expect(screen.queryByText(/restored/i)).not.toBeInTheDocument();
  });

  it('keeps the last keystrokes when the form is closed before the save delay has passed', () => {
    const first = render(<Probe draftKey="demo" />);
    type('name', 'Quick');
    first.unmount();
    expect(readDraft('demo', { ...EMPTY }, ['secret'])).toEqual({ name: 'Quick' });
  });

  it('never keeps the fields it is told to leave out', () => {
    const first = render(<Probe draftKey="demo" />);
    type('name', 'x'); type('secret', 'hunter2');
    settle();
    first.unmount();
    render(<Probe draftKey="demo" />);
    expect(screen.getByLabelText('secret')).toHaveValue('');
    expect(window.sessionStorage.getItem('ws-draft:anon:demo')).not.toContain('hunter2');
  });

  it('after clearDraft (the form was saved) the next time it opens it is empty, even though it was just closed', () => {
    const first = render(<Probe draftKey="demo" />);
    type('name', 'Saved');
    settle();
    act(() => latest!.clearDraft());
    first.unmount();
    render(<Probe draftKey="demo" />);
    expect(screen.getByLabelText('name')).toHaveValue('');
  });

  it('with no key (editing) it is plain useForm: nothing is read, saved or restored', () => {
    window.sessionStorage.setItem('ws-draft:anon:demo', JSON.stringify({ v: 1, savedAt: Date.now(), fields: 'name,notes', values: { name: 'old draft' } }));
    const first = render(<Probe draftKey={null} />);
    expect(screen.getByLabelText('name')).toHaveValue('');
    type('name', 'edited');
    settle();
    first.unmount();
    expect(window.sessionStorage.getItem('ws-draft:anon:demo')).toContain('old draft');
  });

  it('typing back to the untouched form leaves no draft', () => {
    const first = render(<Probe draftKey="demo" />);
    type('name', 'x'); settle();
    type('name', ''); settle();
    first.unmount();
    expect(window.sessionStorage.length).toBe(0);
  });

  it('applyDraft puts the saved draft on top of the values a form resets to when it opens', () => {
    const first = render(<Probe draftKey="demo" />);
    type('notes', 'half written'); settle();
    first.unmount();
    render(<Probe draftKey="demo" />);
    const merged = latest!.applyDraft({ name: 'from target', notes: '', secret: '' });
    expect(merged).toEqual({ name: 'from target', notes: 'half written', secret: '' });
    expect(latest!.applyDraft({ name: 'a', notes: 'b', secret: 'c' })).toEqual({ name: 'a', notes: 'half written', secret: 'c' });
  });

  it('applyDraft leaves values alone while there is no key', () => {
    render(<Probe draftKey={null} />);
    const values = { name: 'a', notes: 'b', secret: 'c' };
    expect(latest!.applyDraft(values)).toBe(values);
  });

  it('values given after the form opened (rebase) count as untouched, so they alone never make a draft', () => {
    const first = render(<Probe draftKey="demo" />);
    act(() => { latest!.rebase({ notes: 'from a query' }); latest!.setValue('notes', 'from a query'); });
    settle();
    first.unmount();
    expect(window.sessionStorage.length).toBe(0);
  });
});
