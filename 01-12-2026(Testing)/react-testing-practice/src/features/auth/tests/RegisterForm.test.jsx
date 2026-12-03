
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegisterForm from '../components/RegisterForm.jsx';

describe('RegisterForm', () => {
  // Test 1: Check form rendering
  it('should render all registration fields', () => {
    render(<RegisterForm />);

    expect(
      screen.getByRole('heading', { name: 'Create Account' })
    ).toBeInTheDocument();

    expect(screen.getByLabelText('Full Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Register' })
    ).toBeInTheDocument();
  });

  // Test 2: Check input handling
  it('should update input values when the user types', async () => {
    const user = userEvent.setup();

    render(<RegisterForm />);

    const nameInput = screen.getByLabelText('Full Name');
    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Password');

    await user.type(nameInput, 'John');
    await user.type(emailInput, 'john@example.com');
    await user.type(passwordInput, 'Password123');

    expect(nameInput).toHaveValue('John');
    expect(emailInput).toHaveValue('john@example.com');
    expect(passwordInput).toHaveValue('Password123');
  });

  // Test 3: Check empty form validation
  it('should show errors when all fields are empty', async () => {
    const user = userEvent.setup();

    render(<RegisterForm />);

    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
  });

  // Test 4: Check invalid email
  it('should show an error for an invalid email', async () => {
    const user = userEvent.setup();

    render(<RegisterForm />);

    await user.type(screen.getByLabelText('Full Name'), 'John');
    await user.type(screen.getByLabelText('Email'), 'invalid-email');
    await user.type(screen.getByLabelText('Password'), 'Password123');

    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(
      screen.getByText('Please enter a valid email')
    ).toBeInTheDocument();
  });

  // Test 5: Check short password
  it('should show an error when password is shorter than 8 characters', async () => {
    const user = userEvent.setup();

    render(<RegisterForm />);

    await user.type(screen.getByLabelText('Full Name'), 'John');
    await user.type(screen.getByLabelText('Email'), 'john@example.com');
    await user.type(screen.getByLabelText('Password'), 'abc123');

    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(
      screen.getByText('Password must be at least 8 characters')
    ).toBeInTheDocument();
  });

  // Test 6: Check successful registration
  it('should submit registration data when all fields are valid', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();

    render(<RegisterForm onSubmit={handleSubmit} />);

    await user.type(screen.getByLabelText('Full Name'), 'John');
    await user.type(screen.getByLabelText('Email'), 'john@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123');

    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);

    expect(handleSubmit).toHaveBeenCalledWith({
      name: 'John',
      email: 'john@example.com',
      password: 'Password123',
    });
  });
});
