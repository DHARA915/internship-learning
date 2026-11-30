import { Link } from 'react-router-dom';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { RegisterForm } from '@/features/auth/components/RegisterForm';

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      subtitle="Book seats in seconds and keep all your tickets in one place."
      footer={<>Already have an account? <Link to="/login" className="font-medium text-brand hover:underline">Sign in</Link></>}
    >
      <RegisterForm />
    </AuthShell>
  );
}
