import { useState } from 'react';

export default function PasswordReset({ onBack }) {
  const [page, setPage] = useState('forgot');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');

  // Forgot password
  const handleForgotPassword = (event) => {
    event.preventDefault();

    setMessage('Password reset link sent successfully!');
  };

  // Reset password
  const handleResetPassword = (event) => {
    event.preventDefault();

    if (password !== confirmPassword) {
      setMessage('Passwords do not match');
      return;
    }

    setMessage('Password reset successful!');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow">

        {page === 'forgot' ? (
          <>
            <h1 className="mb-6 text-center text-2xl font-bold">
              Forgot Password
            </h1>

            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="mb-1 block font-medium">
                  Email
                </label>

                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setMessage('');
                  }}
                  required
                  className="w-full rounded border p-2"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded bg-blue-600 p-2 text-white"
              >
                Send Reset Link
              </button>
            </form>

            {message && (
              <p role="status" className="mt-4 text-center text-sm text-blue-600">
                {message}
              </p>
            )}

            {message === 'Password reset link sent successfully!' && (
              <button
                type="button"
                onClick={() => {
                  setMessage('');
                  setPage('reset');
                }}
                className="mt-4 w-full text-blue-600 underline"
              >
                Continue to Reset Password
              </button>
            )}
          </>
        ) : (
          <>
            <h1 className="mb-6 text-center text-2xl font-bold">
              Reset Password
            </h1>

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label htmlFor="new-password" className="mb-1 block font-medium">
                  New Password
                </label>

                <input
                  id="new-password"
                  type="password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setMessage('');
                  }}
                  required
                  className="w-full rounded border p-2"
                />
              </div>

              <div>
                <label htmlFor="confirm-new-password" className="mb-1 block font-medium">
                  Confirm Password
                </label>

                <input
                  id="confirm-new-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    setMessage('');
                  }}
                  required
                  className="w-full rounded border p-2"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded bg-green-600 p-2 text-white"
              >
                Reset Password
              </button>
            </form>

            {message && (
              <p role="status" className="mt-4 text-center text-sm text-blue-600">
                {message}
              </p>
            )}
          </>
        )}

        <button
          type="button"
          onClick={onBack}
          className="mt-6 w-full text-gray-600 underline"
        >
          Back to Login
        </button>
      </div>
    </div>
  );
}
