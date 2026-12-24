import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LogIn, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { useLogin } from '@/hooks/queries/auth/useLogin';
import { loginSchema, type LoginFormValues } from '../schemas/login.schema';

interface LoginFormProps {
  onSuccess: () => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
  const login = useLogin();
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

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
      <Controller control={control} name="username" render={({ field }) => (
        <FormField type="text" look="auth" className="mb-3" name="username" label="Username" size="lg" autoComplete="username"
          placeholder="Enter Username" value={field.value} onChange={(value) => field.onChange(value)} onBlur={field.onBlur} inputRef={field.ref}
          error={errors.username?.message} />
      )} />

      <Controller control={control} name="password" render={({ field }) => (
        <FormField type="password" look="auth" name="password" label="Password" size="lg"
          autoComplete="current-password" placeholder="Enter Password" value={field.value} onChange={(value) => field.onChange(value)}
          onBlur={field.onBlur} inputRef={field.ref} error={errors.password?.message} />
      )} />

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
