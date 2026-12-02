import { DEMO_CREDENTIALS, isDemoMode } from '../constants/demo';

/** Green "Demo Credentials" notice — demo (development) mode only. */
export function DemoCredentials() {
  if (!isDemoMode) return null;
  return (
    <div className="mb-[18px] rounded-[10px] border border-notice-line bg-notice px-4 py-3 text-center">
      <p className="text-[13px] leading-[1.6] text-notice-foreground">
        <strong>Demo Credentials</strong> — Username: <strong>{DEMO_CREDENTIALS.username}</strong> • Password:{' '}
        <strong>{DEMO_CREDENTIALS.password}</strong>
      </p>
    </div>
  );
}
