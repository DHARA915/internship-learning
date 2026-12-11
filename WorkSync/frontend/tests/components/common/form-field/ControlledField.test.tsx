import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ControlledField } from '@/components/common/form-field/ControlledField';
import { setServerErrors } from '@/components/common/form-field/serverErrors';

const schema = z.object({ title: z.string().trim().min(1, 'Title is required'), kind: z.string().min(1, 'Choose a kind'), agree: z.boolean() });
type Values = z.infer<typeof schema>;

function Demo({ onSave, failWith }: { onSave: (values: Values) => void; failWith?: Error }) {
  const { control, handleSubmit, setError } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { title: '', kind: '', agree: false } });
  const submit = handleSubmit((values) => { try { if (failWith) throw failWith; onSave(values); } catch (error) { setServerErrors(error, setError); } });
  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <ControlledField control={control} name="title" label="Title" required />
      <ControlledField control={control} name="kind" type="select" label="Kind" options={[{ label: 'Paid', value: 'paid' }, { label: 'Unpaid', value: 'unpaid' }]} />
      <ControlledField control={control} name="agree" type="checkbox" label="I agree" />
      <button type="submit">Save</button>
    </form>
  );
}

describe('ControlledField', () => {
  it('shows each field’s schema message under it and does not save an invalid form', async () => {
    const onSave = vi.fn();
    render(<Demo onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Choose a kind')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves what was typed, chosen and ticked', async () => {
    const onSave = vi.fn();
    render(<Demo onSave={onSave} />);
    await userEvent.type(screen.getByLabelText(/Title/), '  Weekend cover ');
    await userEvent.click(screen.getByRole('combobox', { name: /Kind/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Paid' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'I agree' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({ title: 'Weekend cover', kind: 'paid', agree: true });
  });

  it('puts the server’s field errors under the matching fields', async () => {
    const failure = Object.assign(new Error('Could not save'), { errors: { title: 'This title is taken' } });
    render(<Demo onSave={vi.fn()} failWith={failure} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'A');
    await userEvent.click(screen.getByRole('combobox', { name: /Kind/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Paid' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This title is taken')).toBeInTheDocument();
  });
});
