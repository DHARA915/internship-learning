import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Loader2, LogIn, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/form-field/FormField';
import { applyServerErrors } from '@/lib/form-errors';
import { cn } from '@/lib/utils';
import { DEMO_ACCOUNTS, USE_MOCK } from '../api/auth.api';
import { homePathFor, useAuth } from '../AuthContext';
import type { Role } from '../types';
import { FormAlert } from './FormAlert';

// mirrors backend/src/validators/auth.validator.ts (loginSchema)
const schema = z.object({
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});
type FormData = z.infer<typeof schema>;
const FIELDS = ['email', 'password'] as const;

const ROLES: { key: Role; label: string; icon: typeof User }[] = [
  { key: 'user', label: 'User', icon: User },
  { key: 'admin', label: 'Admin', icon: ShieldCheck },
];

export function LoginForm() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [role, setRole] = useState<Role>('user');
  const [formError, setFormError] = useState<string>();

  const { control, handleSubmit, setValue, setError, clearErrors, formState: { isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    mode: 'onTouched', // first check on blur, then live
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (data) => {
    setFormError(undefined);
    try {
      const user = await login(data, role);
      toast.success(`Welcome back, ${user.name}`);
      // go back to the page that sent us here, if it belongs to this role
      const home = homePathFor(user.role);
      navigate(from?.startsWith(home) ? from : home, { replace: true });
    } catch (e) {
      setFormError(applyServerErrors(e, setError, FIELDS));
    }
  });

  const switchRole = (next: Role) => {
    setRole(next);
    setFormError(undefined);
    clearErrors();
  };

  const fillDemo = () => {
    setValue('email', DEMO_ACCOUNTS[role].email, { shouldValidate: true });
    setValue('password', DEMO_ACCOUNTS[role].password, { shouldValidate: true });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div role="group" aria-label="Sign in as" className="grid grid-cols-2 gap-1 rounded-xl bg-tertiary p-1">
        {ROLES.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-pressed={role === key}
            onClick={() => switchRole(key)}
            className={cn(
              'flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              role === key ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-4" />{label}
          </button>
        ))}
      </div>

      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <FormField
            type="email" name={field.name} label="Email" required size="lg"
            leftIcon={<Mail />} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <FormField
            type="password" name={field.name} label="Password" required size="lg" placeholder="Your password"
            leftIcon={<Lock />} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />

      <FormAlert message={formError} />

      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="animate-spin" /> : <LogIn />}
        {isSubmitting ? 'Signing in…' : `Sign in as ${role === 'admin' ? 'Admin' : 'User'}`}
      </Button>

      {(USE_MOCK || import.meta.env.DEV) && (
        <Button type="button" variant="ghost" size="sm" onClick={fillDemo} className="self-center text-brand">
          Fill demo {role} credentials
        </Button>
      )}
    </form>
  );
}
