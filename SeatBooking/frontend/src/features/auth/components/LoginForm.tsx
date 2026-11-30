import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Loader2, LogIn, Mail, Lock, ShieldCheck, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/form-field/FormField';
import { cn } from '@/lib/utils';
import { DEMO_ACCOUNTS, USE_MOCK } from '../api/auth.api';
import { homePathFor, useAuth } from '../AuthContext';
import type { Role } from '../types';

const schema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
type FormData = z.infer<typeof schema>;

const ROLES: { key: Role; label: string; icon: typeof User }[] = [
  { key: 'user', label: 'User', icon: User },
  { key: 'admin', label: 'Admin', icon: ShieldCheck },
];

export function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>('user');
  const [formError, setFormError] = useState('');
  const { handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });
  const values = watch();

  const onSubmit = handleSubmit(async (data) => {
    setFormError('');
    try {
      const user = await login(data, role);
      toast.success(`Welcome back, ${user.name}`);
      navigate(homePathFor(user.role), { replace: true });
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Login failed');
    }
  });

  const fillDemo = () => {
    setValue('email', DEMO_ACCOUNTS[role].email);
    setValue('password', DEMO_ACCOUNTS[role].password);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div role="group" aria-label="Sign in as" className="grid grid-cols-2 gap-1 rounded-xl bg-line p-1">
        {ROLES.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={role === key}
            onClick={() => { setRole(key); setFormError(''); }}
            className={cn(
              'flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors',
              role === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-4" />{label}
          </button>
        ))}
      </div>

      <FormField type="email" name="email" label="Email" placeholder="you@example.com" autoComplete="email" leftIcon={<Mail className="size-4" />}
        value={values.email} onChange={(v) => setValue('email', v, { shouldValidate: !!errors.email })} error={errors.email?.message} required />
      <FormField type="password" name="password" label="Password" placeholder="Your password" autoComplete="current-password" leftIcon={<Lock className="size-4" />}
        value={values.password} onChange={(v) => setValue('password', v, { shouldValidate: !!errors.password })} error={errors.password?.message} required />

      {formError && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{formError}</p>}

      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="animate-spin" /> : <LogIn />}
        Sign in as {role === 'admin' ? 'Admin' : 'User'}
      </Button>

      {USE_MOCK && (
        <button type="button" onClick={fillDemo} className="text-center text-sm text-brand hover:underline">
          Fill demo {role} credentials
        </button>
      )}
    </form>
  );
}
