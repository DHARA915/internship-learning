
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginForm from '../components/LoginForm.jsx';

describe('LoginForm', () => {
  // Test 1: Form rendering
  it('should render all login fields', () => {
    render(<LoginForm />);

    expect(
      screen.getByRole('heading', { name: 'Login' })
    ).toBeInTheDocument();

    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Login' })
    ).toBeInTheDocument();
  });

  // Test 2: Input handling
  it('should update input values when the user types', async () => {
    const user = userEvent.setup();

    render(<LoginForm />);

    const emailInput = screen.getByLabelText('Email');
    const passwordInput = screen.getByLabelText('Password');

    await user.type(emailInput, 'john@example.com');
    await user.type(passwordInput, 'Password123');

    expect(emailInput).toHaveValue('john@example.com');
    expect(passwordInput).toHaveValue('Password123');
  });

  // Test 3: Empty form validation
  it('should show errors when all fields are empty', async () => {
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.click(screen.getByRole('button', { name: 'Login' }));

    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
  });

  // Test 4: Invalid email validation
  it('should show an error for an invalid email', async () => {
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.type(screen.getByLabelText('Email'), 'invalid-email');
    await user.type(screen.getByLabelText('Password'), 'Password123');

    await user.click(screen.getByRole('button', { name: 'Login' }));

    expect(
      screen.getByText('Please enter a valid email')
    ).toBeInTheDocument();
  });

  // Test 5: Successful login submission
  it('should submit login data when all fields are valid', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn();

    render(<LoginForm onSubmit={handleSubmit} />);

    await user.type(screen.getByLabelText('Email'), 'john@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123');

    await user.click(screen.getByRole('button', { name: 'Login' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);

    expect(handleSubmit).toHaveBeenCalledWith({
      email: 'john@example.com',
      password: 'Password123',
    });
  });
});
