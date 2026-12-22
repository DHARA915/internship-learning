
import { useState } from 'react';

export default function RoleBasedAccess({ onBack }) {
  const [selectedRole, setSelectedRole] = useState('');
  const [role, setRole] = useState('');
  const [activePage, setActivePage] = useState('');
  const [message, setMessage] = useState('');

  // Login with selected role
  const handleLogin = () => {
    if (!selectedRole) {
      setMessage('Please select a role.');
      return;
    }

    setRole(selectedRole);
    setActivePage('dashboard');
    setMessage('');
  };

  // Protect Admin Panel
  const openAdminPanel = () => {
    if (role !== 'admin') {
      setMessage('Access denied: Admin only!');
      return;
    }

    setActivePage('admin');
    setMessage('');
  };

  // Protect Employee Panel
  const openEmployeePanel = () => {
    setActivePage('employee');
    setMessage('');
  };

  const handleLogout = () => {
    setRole('');
    setSelectedRole('');
    setActivePage('');
    setMessage('');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
      <div className="w-full max-w-lg rounded-xl bg-white p-8 shadow">

        {!role ? (
          <>
            <h1 className="mb-6 text-center text-2xl font-bold">
              Role-Based Access
            </h1>

            <label htmlFor="role-select" className="mb-2 block font-medium">
              Select Role
            </label>

            <select
              id="role-select"
              value={selectedRole}
              onChange={(event) => {
                setSelectedRole(event.target.value);
                setMessage('');
              }}
              className="w-full rounded border p-2"
            >
              <option value="">Choose a role</option>
              <option value="admin">Admin</option>
              <option value="employee">Employee</option>
            </select>

            <button
              type="button"
              onClick={handleLogin}
              className="mt-4 w-full rounded bg-blue-600 p-2 text-white"
            >
              Login
            </button>
          </>
        ) : activePage === 'dashboard' ? (
          <>
            <h1 className="mb-3 text-center text-2xl font-bold">
              Protected Dashboard
            </h1>

            <p className="mb-6 text-center text-gray-600">
              Logged in as: <strong>{role}</strong>
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={openAdminPanel}
                className="w-full rounded bg-purple-600 p-3 text-white"
              >
                Admin Panel
              </button>

              <button
                type="button"
                onClick={openEmployeePanel}
                className="w-full rounded bg-green-600 p-3 text-white"
              >
                Employee Panel
              </button>
            </div>
          </>
        ) : activePage === 'admin' ? (
          <>
            <h1 className="mb-4 text-2xl font-bold">
              Admin Panel
            </h1>

            <p className="mb-4 text-green-600">
              Welcome, Admin! You have full access.
            </p>

            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="rounded bg-blue-600 px-4 py-2 text-white"
            >
              Back to Dashboard
            </button>
          </>
        ) : (
          <>
            <h1 className="mb-4 text-2xl font-bold">
              Employee Panel
            </h1>

            <p className="mb-4 text-green-600">
              Welcome, Employee!
            </p>

            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="rounded bg-blue-600 px-4 py-2 text-white"
            >
              Back to Dashboard
            </button>
          </>
        )}

        {message && (
          <p role="alert" className="mt-4 text-center text-red-600">
            {message}
          </p>
        )}

        {role && (
          <button
            type="button"
            onClick={handleLogout}
            className="mt-6 w-full text-red-600 underline"
          >
            Logout
          </button>
        )}

        <button
          type="button"
          onClick={onBack}
          className="mt-4 w-full text-gray-600 underline"
        >
          Back to Login
        </button>
      </div>
    </div>
  );
}
