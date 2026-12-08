import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router';
import { KeyRound, LoaderCircle } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { FormField } from '@/components/common/form-field';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/services/http/apiError';
import { paths } from '@/routes/paths';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { useLogout } from '@/hooks/queries/auth/useLogout';
import { useChangePassword } from '@/hooks/queries/auth/useChangePassword';
import { changePasswordSchema, type ChangePasswordValues } from '../schemas/changePassword.schema';
import { PasswordStrength } from '../components/PasswordStrength';

const FIELDS: (keyof ChangePasswordValues)[] = ['current_password', 'new_password', 'confirm_password'];

/**
 * Change password. Forced after HR issues a temporary password (nothing else opens until it's done);
 * otherwise reached from the account menu. Other sessions end when the password changes.
 */
export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const { data: session } = useCurrentUser();
  const forced = !!session?.user.mustChangePassword;
  const change = useChangePassword();
  const logout = useLogout();
  useDocumentTitle('Change password');

  const { control, handleSubmit, setError, watch, formState: { errors } } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: '', new_password: '', confirm_password: '' },
  });

  const onSubmit = handleSubmit((values) => change.mutate(values, {
    onSuccess: () => navigate(paths.root(), { replace: true }),
    onError: (err) => {
      if (err instanceof ApiError) for (const [currentField, message] of Object.entries(err.errors)) if (FIELDS.includes(currentField as never)) setError(currentField as keyof ChangePasswordValues, { message });
    },
  }));
  const formError = change.error && !(change.error instanceof ApiError && Object.keys(change.error.errors).length) ? change.error.message : null;

  const field = (name: keyof ChangePasswordValues, label: string, autoComplete: string) => (
    <Controller control={control} name={name} render={({ field: currentField }) => (
      <FormField type="password" look="auth" className="mb-3" name={name} label={label} size="lg" autoComplete={autoComplete} required
        value={currentField.value} onChange={(value) => currentField.onChange(value)} onBlur={currentField.onBlur} inputRef={currentField.ref} error={errors[name]?.message} />
    )} />
  );

  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-background p-4 font-[Arial,Helvetica,sans-serif]">
      <div className="w-full max-w-[450px] rounded-2xl bg-auth-card p-6 text-[16px] leading-6 shadow-auth sm:p-[50px]">
        <BrandLogo size="lg" className="mx-auto mb-4" />
        <h1 className="mb-2 text-center text-[26px] leading-9 font-bold text-foreground">{forced ? 'Set your password' : 'Change password'}</h1>
        <p className="mb-5 text-center text-[14px] leading-5 text-form-label">
          {forced
            ? `Hi ${session?.user.fullName ?? ''}, replace the temporary password HR gave you to continue.`
            : 'You will stay signed in here; your other devices will be signed out.'}
        </p>
        <form onSubmit={onSubmit} noValidate aria-label="Change password">
          {field('current_password', forced ? 'Temporary password' : 'Current password', 'current-password')}
          <Controller control={control} name="new_password" render={({ field: currentField }) => (
            <div className="mb-3">
              <FormField type="password" look="auth" name="new_password" label="New password" size="lg" autoComplete="new-password" required
                value={currentField.value} onChange={(value) => currentField.onChange(value)} onBlur={currentField.onBlur} inputRef={currentField.ref} error={errors.new_password?.message} />
              <PasswordStrength value={watch('new_password')} />
            </div>
          )} />
          {field('confirm_password', 'Confirm new password', 'new-password')}
          {formError && <p role="alert" className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-xs text-destructive">{formError}</p>}
          <Button type="submit" size="lg" fullWidth className="mt-3 gap-3" disabled={change.isPending}>
            {change.isPending ? <LoaderCircle className="size-5 animate-spin" /> : <KeyRound className="size-5" />}
            {change.isPending ? 'Saving…' : 'Save password'}
          </Button>
          <Button variant="link" className="mt-4 w-full justify-center text-[14px] text-text-soft hover:text-primary hover:no-underline"
            onClick={() => (forced ? logout.mutate(undefined, { onSettled: () => navigate(paths.login(), { replace: true }) }) : navigate(-1))}>
            {forced ? 'Sign out' : 'Cancel'}
          </Button>
        </form>
      </div>
    </main>
  );
}
