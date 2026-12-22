
import { useState } from 'react';

import EmployeeDetails from './components/EmployeeDetails.jsx';
import UserManagement from './components/UserManagement.jsx';
import FileManagement from './components/FileManagement.jsx';
import PasswordReset from './components/PasswordReset.jsx';
import RoleBasedAccess from './components/RoleBasedAccess.jsx';

export default function App() {
  const [page, setPage] = useState('login');

  const [loginData, setLoginData] = useState({
    email: '',
    password: '',
  });

  const [registerData, setRegisterData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  const [loginError, setLoginError] = useState('');
  const [registerMessage, setRegisterMessage] = useState('');

  // Login input changes
  const handleLoginChange = (event) => {
    const { name, value } = event.target;

    setLoginData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setLoginError('');
  };

  // Registration input changes
  const handleRegisterChange = (event) => {
    const { name, value } = event.target;

    setRegisterData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setRegisterMessage('');
  };

  // Login
  const handleLogin = (event) => {
    event.preventDefault();

    if (
      loginData.email === 'employee@example.com' &&
      loginData.password === 'Password@123'
    ) {
      setLoginError('');
      setPage('dashboard');
    } else {
      setLoginError('Invalid email or password');
    }
  };

  // Registration
  const handleRegister = (event) => {
    event.preventDefault();

    if (registerData.password !== registerData.confirmPassword) {
      setRegisterMessage('Passwords do not match');
      return;
    }

    setRegisterMessage('Registration successful');

    setRegisterData({
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    });
  };

  // Logout
  const handleLogout = () => {
    setLoginData({
      email: '',
      password: '',
    });

    setPage('login');
  };

  // Employee Details page
  if (page === 'employee') {
    return (
      <EmployeeDetails onBack={() => setPage('dashboard')} />
    );
  }

  // User Management page
  if (page === 'users') {
    return (
      <UserManagement onBack={() => setPage('dashboard')} />
    );
  }

  // File Management page
  if (page === 'files') {
    return (
      <FileManagement onBack={() => setPage('dashboard')} />
    );
  }

  // Password Reset page
  if (page === 'password-reset') {
    return (
      <PasswordReset onBack={() => setPage('login')} />
    );
  }

  // Role-Based Access page
  if (page === 'roles') {
    return (
      <RoleBasedAccess onBack={() => setPage('login')} />
    );
  }

  // Dashboard
  if (page === 'dashboard') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
        <div className="w-full max-w-lg rounded-xl bg-white p-8 text-center shadow">
          <h1 className="mb-3 text-3xl font-bold">
            Dashboard
          </h1>

          <p className="mb-8 text-gray-600">
            Welcome! You have successfully logged in.
          </p>

          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setPage('employee')}
              className="w-full rounded bg-blue-600 px-4 py-3 text-white hover:bg-blue-700"
            >
              Employee Details
            </button>

            <button
              type="button"
              onClick={() => setPage('users')}
              className="w-full rounded bg-purple-600 px-4 py-3 text-white hover:bg-purple-700"
            >
              User Management
            </button>

            <button
              type="button"
              onClick={() => setPage('files')}
              className="w-full rounded bg-green-600 px-4 py-3 text-white hover:bg-green-700"
            >
              File Management
            </button>

            <button
              type="button"
              onClick={() => setPage('roles')}
              className="w-full rounded bg-orange-600 px-4 py-3 text-white hover:bg-orange-700"
            >
              Role-Based Access
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full rounded bg-red-600 px-4 py-3 text-white hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Registration page
  if (page === 'register') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
        <div className="w-full max-w-md rounded-xl bg-white p-8 shadow">
          <h1 className="mb-6 text-center text-2xl font-bold">
            Registration
          </h1>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label htmlFor="register-name" className="mb-1 block font-medium">
                Name
              </label>

              <input
                id="register-name"
                name="name"
                type="text"
                value={registerData.name}
                onChange={handleRegisterChange}
                required
                className="w-full rounded border p-2"
              />
            </div>

            <div>
              <label htmlFor="register-email" className="mb-1 block font-medium">
                Email
              </label>

              <input
                id="register-email"
                name="email"
                type="email"
                value={registerData.email}
                onChange={handleRegisterChange}
                required
                className="w-full rounded border p-2"
              />
            </div>

            <div>
              <label htmlFor="register-password" className="mb-1 block font-medium">
                Password
              </label>

              <input
                id="register-password"
                name="password"
                type="password"
                value={registerData.password}
                onChange={handleRegisterChange}
                required
                className="w-full rounded border p-2"
              />
            </div>

            <div>
              <label htmlFor="confirm-password" className="mb-1 block font-medium">
                Confirm Password
              </label>

              <input
                id="confirm-password"
                name="confirmPassword"
                type="password"
                value={registerData.confirmPassword}
                onChange={handleRegisterChange}
                required
                className="w-full rounded border p-2"
              />
            </div>

            {registerMessage && (
              <p role="status" className="text-sm text-blue-600">
                {registerMessage}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded bg-blue-600 p-2 text-white hover:bg-blue-700"
            >
              Register
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setRegisterMessage('');
              setPage('login');
            }}
            className="mt-4 w-full text-blue-600"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  // Login page
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow">
        <h1 className="mb-6 text-center text-2xl font-bold">
          Login
        </h1>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block font-medium">
              Email
            </label>

            <input
              id="login-email"
              name="email"
              type="email"
              value={loginData.email}
              onChange={handleLoginChange}
              required
              className="w-full rounded border p-2"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1 block font-medium">
              Password
            </label>

            <input
              id="login-password"
              name="password"
              type="password"
              value={loginData.password}
              onChange={handleLoginChange}
              required
              className="w-full rounded border p-2"
            />
          </div>

          {loginError && (
            <p role="alert" className="text-sm text-red-600">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded bg-blue-600 p-2 text-white hover:bg-blue-700"
          >
            Login
          </button>
        </form>

        <button
          type="button"
          onClick={() => setPage('password-reset')}
          className="mt-3 w-full text-blue-600"
        >
          Forgot Password?
        </button>

        <button
          type="button"
          onClick={() => {
            setRegisterMessage('');
            setPage('register');
          }}
          className="mt-3 w-full text-blue-600"
        >
          Go to Register
        </button>
      </div>
    </div>
  );
}
