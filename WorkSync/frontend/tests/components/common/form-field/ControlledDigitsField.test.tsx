import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { describe, expect, it } from 'vitest';
import { ControlledDigitsField } from '@/components/common/form-field';

function Harness({ onValue }: { onValue: (value: string) => void }) {
  const { control, watch } = useForm({ defaultValues: { zip: '' } });
  onValue(watch('zip'));
  return <ControlledDigitsField control={control} name="zip" label="Zip Code" maxLength={10} />;
}

describe('ControlledDigitsField', () => {
  it('keeps letters and symbols out of the box and the form value', async () => {
    let value = '';
    render(<Harness onValue={(current) => { value = current; }} />);
    const input = screen.getByLabelText('Zip Code');
    await userEvent.type(input, 'ab5-6 0x001');
    expect(input).toHaveValue('560001');
    expect(value).toBe('560001');
  });

  it('shows the numeric keypad and stops at the longest length', async () => {
    render(<Harness onValue={() => {}} />);
    const input = screen.getByLabelText('Zip Code');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    await userEvent.type(input, '123456789012');
    expect(input).toHaveValue('1234567890');
  });

  it('cleans pasted text', async () => {
    render(<Harness onValue={() => {}} />);
    const input = screen.getByLabelText('Zip Code');
    await userEvent.click(input);
    await userEvent.paste('560 001-AB');
    expect(input).toHaveValue('560001');
  });
});
