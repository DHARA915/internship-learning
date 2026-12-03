import { cn } from '@/lib/cn';
import { DEMO_ACCOUNTS, isDemoMode } from '../constants/demo';
import type { LoginFormValues } from '../schemas/login.schema';

interface DemoCredentialsProps {
  selected: string;
  onPick: (values: LoginFormValues) => void;
}

/** Green "Demo Credentials" notice — demo (development) mode only. Pick a role to fill the form. */
export function DemoCredentials({ selected, onPick }: DemoCredentialsProps) {
  if (!isDemoMode) return null;
  const current = DEMO_ACCOUNTS.find((a) => a.username === selected) ?? DEMO_ACCOUNTS[0]!;
  return (
    <div className="mb-[18px] rounded-[10px] border border-notice-line bg-notice px-4 py-3 text-center">
      <p className="text-[13px] leading-[1.6] text-notice-foreground">
        <strong>Demo Credentials</strong> — Username: <strong>{current.username}</strong> • Password: <strong>{current.password}</strong>
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-1.5" role="group" aria-label="Sign in as">
        {DEMO_ACCOUNTS.map((a) => (
          <button key={a.username} type="button" title={`${a.who} (${a.username})`} aria-pressed={a.username === current.username}
            onClick={() => onPick({ username: a.username, password: a.password })}
            className={cn('rounded-full border px-2.5 py-0.5 text-[12px] font-semibold transition-colors',
              a.username === current.username ? 'border-notice-foreground bg-notice-foreground text-notice' : 'border-notice-line text-notice-foreground hover:border-notice-foreground')}>
            {a.role}
          </button>
        ))}
      </div>
    </div>
  );
}
