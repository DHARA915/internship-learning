import { cn } from '@/lib/cn';
import { PASSWORD_MIN } from '../schemas/changePassword.schema';

/** Length-based meter (NIST: length beats symbols). Long passphrases score highest. */
export function PasswordStrength({ value }: { value: string }) {
  const length = [...value].length;
  const level = length === 0 ? 0 : length < PASSWORD_MIN ? 1 : length < 20 ? 2 : 3;
  const label = ['', `${PASSWORD_MIN - length} more character${PASSWORD_MIN - length === 1 ? '' : 's'}`, 'Good', 'Strong'][level];
  return (
    <div className="mt-1.5" aria-live="polite">
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3].map((index) => (
          <span key={index} className={cn('h-1 flex-1 rounded-full bg-muted', level >= index && (level === 1 ? 'bg-destructive' : level === 2 ? 'bg-warning' : 'bg-success'))} />
        ))}
      </div>
      <p className="mt-1 text-[12px] text-text-soft">
        {label || `At least ${PASSWORD_MIN} characters. A few unrelated words make a strong, easy-to-remember password.`}
      </p>
    </div>
  );
}
