import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Loader2, Lock, Mail, User, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/form-field/FormField';
import { applyServerErrors } from '@/lib/form-errors';
import { homePathFor, useAuth } from '../AuthContext';
import { FormAlert } from './FormAlert';

// mirrors backend/src/validators/auth.validator.ts (registerSchema) + a confirm field
const schema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120, 'Name is too long'),
    email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password must be at most 72 characters')
      .regex(/[A-Za-z]/, 'Password must contain a letter')
      .regex(/[0-9]/, 'Password must contain a number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });

type FormData = z.infer<typeof schema>;
const FIELDS = ['name', 'email', 'password'] as const;

export function RegisterForm() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string>();

  const { control, handleSubmit, setError, trigger, getFieldState, formState: { isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async ({ confirmPassword: _c, ...payload }) => {
    setFormError(undefined);
    try {
      const user = await register(payload);
      toast.success(`Welcome to SeatBook, ${user.name}`);
      navigate(homePathFor(user.role), { replace: true });
    } catch (e) {
      // 409 "email already exists" belongs on the email field
      if (e instanceof Error && /already exists/i.test(e.message)) {
        setError('email', { type: 'server', message: e.message }, { shouldFocus: true });
        return;
      }
      setFormError(applyServerErrors(e, setError, FIELDS));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <FormField
            name={field.name} label="Full name" required size="lg" placeholder="Aarav Shah" autoComplete="name"
            leftIcon={<User />} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />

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
            type="password" name={field.name} label="Password" required size="lg" placeholder="Create a password"
            autoComplete="new-password" helperText="At least 8 characters, with a letter and a number"
            leftIcon={<Lock />} value={field.value} onBlur={field.onBlur} error={fieldState.error?.message}
            onChange={(v) => {
              field.onChange(v);
              // keep "Passwords do not match" in sync once the confirm field has been touched
              if (getFieldState('confirmPassword').isTouched) void trigger('confirmPassword');
            }}
          />
        )}
      />

      <Controller
        control={control}
        name="confirmPassword"
        render={({ field, fieldState }) => (
          <FormField
            type="password" name={field.name} label="Confirm password" required size="lg" placeholder="Repeat the password"
            autoComplete="new-password" leftIcon={<Lock />} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />

      <FormAlert message={formError} />

      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="animate-spin" /> : <UserPlus />}
        {isSubmitting ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  );
}
