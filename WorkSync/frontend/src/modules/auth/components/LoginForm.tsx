import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/common/FormField';
import { PasswordInput } from '@/components/common/PasswordInput';
import { ApiError } from '@/services/http/apiError';
import { useLogin } from '@/hooks/queries/auth/useLogin';
import { loginSchema, type LoginFormValues } from '../schemas/login.schema';
import { DEMO_CREDENTIALS, isDemoMode } from '../constants/demo';

interface LoginFormProps { onSuccess: () => void }

export function LoginForm({ onSuccess }: LoginFormProps) {
  const login = useLogin();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    // Demo mode (development): pre-filled like the Horilla demo login.
    defaultValues: isDemoMode ? DEMO_CREDENTIALS : { username: '', password: '' },
  });
  const tone = isDemoMode ? 'demo' : 'default';

  const onSubmit = handleSubmit((values) =>
    login.mutate(values, {
      onSuccess,
      onError: (err) => {
        // Field errors from the API go next to their fields; anything else shows above the button.
        if (err instanceof ApiError && Object.keys(err.errors).length) {
          for (const [field, message] of Object.entries(err.errors)) {
            setError(field as keyof LoginFormValues, { message });
          }
        }
      },
    }),
  );

  const formError =
    login.error && !(login.error instanceof ApiError && Object.keys(login.error.errors).length) ? login.error.message : null;

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Sign in">
      <FormField id="username" label="Username" variant="auth" error={errors.username?.message} className="mb-3">
        <Input
          id="username"
          size="lg"
          tone={tone}
          autoComplete="username"
          placeholder="e.g. admin"
          state={errors.username ? 'invalid' : 'default'}
          aria-describedby={errors.username ? 'username-error' : undefined}
          {...register('username')}
        />
      </FormField>

      <FormField id="password" label="Password" variant="auth" error={errors.password?.message}>
        <PasswordInput
          id="password"
          size="lg"
          tone={tone}
          toggle={false}
          className="pr-10"
          autoComplete="current-password"
          placeholder="Enter Password"
          state={errors.password ? 'invalid' : 'default'}
          aria-describedby={errors.password ? 'password-error' : undefined}
          {...register('password')}
        />
      </FormField>

      {formError && (
        <p role="alert" className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-xs text-destructive">
          {formError}
        </p>
      )}

      <Button type="submit" size="lg" fullWidth className="mt-3 gap-3" disabled={login.isPending}>
        {login.isPending ? <LoaderCircle className="size-5 animate-spin" /> : <LogIn className="size-5" />}
        {login.isPending ? 'Signing in…' : 'Sign In'}
      </Button>
    </form>
  );
}
