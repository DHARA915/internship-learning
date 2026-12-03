import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { BrandLogo } from '@/components/common/BrandLogo';
import { APP_NAME } from '@/constants/app';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { paths } from '@/routes/paths';
import { LoginForm } from '../components/LoginForm';
import { DemoCredentials } from '../components/DemoCredentials';
import { DEMO_CREDENTIALS } from '../constants/demo';

/** Only allow same-site relative redirects (prevents open-redirect via ?redirect=). */
const safeRedirect = (value: string | null) => (value && value.startsWith('/') && !value.startsWith('//') ? value : paths.root());

export default function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  useDocumentTitle('Login');
  const [demo, setDemo] = useState(DEMO_CREDENTIALS);

  return (
    // Horilla's login renders in the system sans-serif (Arial on Windows), not the Inter web font.
    <main className="flex min-h-dvh w-full items-center justify-center bg-background p-4 font-[Arial,Helvetica,sans-serif]">
      <div className="w-full max-w-[450px] rounded-2xl bg-auth-card p-6 text-[16px] leading-6 shadow-auth sm:p-[50px]">
        <BrandLogo size="lg" className="mx-auto mb-4" />
        <h1 className="mb-2 text-center text-[30px] leading-9 font-bold text-foreground">Welcome to {APP_NAME}</h1>
        <p className="mb-5 text-center text-[14px] leading-5 text-form-label">Please login to access the dashboard.</p>
        <DemoCredentials selected={demo.username} onPick={setDemo} />
        <LoginForm key={demo.username} initial={demo} onSuccess={() => navigate(safeRedirect(params.get('redirect')), { replace: true })} />
      </div>
    </main>
  );
}
