
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Button from './components/Button.jsx';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

describe('Button Component', () => {
  it('should render the button with the correct text', () => {
    render(<Button text="Save" />);

    const button = screen.getByRole('button', {
      name: 'Save',
    });

    expect(button).toBeInTheDocument();
  });


it('should render custom button text', () => {
  render(<Button text="Submit Form" />);

  expect(
    screen.getByRole('button', { name: 'Submit Form' })
  ).toBeInTheDocument();
});

it('should apply the primary variant class', () => {
  render(<Button text="Save" variant="primary" />);

  const button = screen.getByRole('button', { name: 'Save' });

  expect(button).toHaveClass('btn-primary');
});

it('should apply the danger variant class', () => {
  render(<Button text="Delete" variant="danger" />);

  const button = screen.getByRole('button', { name: 'Delete' });

  expect(button).toHaveClass('btn-danger');
});

it('should be disabled when disabled prop is true', () => {
  render(<Button text="Submit" disabled={true} />);

  const button = screen.getByRole('button', { name: 'Submit' });

  expect(button).toBeDisabled();
});

it('should use the provided button type', () => {
  render(<Button text="Submit" type="submit" />);

  const button = screen.getByRole('button', { name: 'Submit' });

  expect(button).toHaveAttribute('type', 'submit');
});


it('should call onClick when the button is clicked', async () => {
  const user = userEvent.setup();
  const handleClick = vi.fn();

  render(<Button text="Save" onClick={handleClick} />);

  const button = screen.getByRole('button', { name: 'Save' });

  await user.click(button);

  expect(handleClick).toHaveBeenCalled();
  expect(handleClick).toHaveBeenCalledTimes(1);
});


it('should not call onClick when the button is disabled', async () => {
  const user = userEvent.setup();
  const handleClick = vi.fn();

  render(
    <Button
      text="Submit"
      disabled={true}
      onClick={handleClick}
    />
  );

  const button = screen.getByRole('button', { name: 'Submit' });

  expect(button).toBeDisabled();

  await user.click(button);

  expect(handleClick).not.toHaveBeenCalled();
});


});
