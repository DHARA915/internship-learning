import { Link } from 'react-router-dom';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { LoginForm } from '@/features/auth/components/LoginForm';

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue."
      footer={<>New to SeatBook? <Link to="/register" className="font-medium text-brand hover:underline">Create an account</Link></>}
    >
      <LoginForm />
    </AuthShell>
  );
}
