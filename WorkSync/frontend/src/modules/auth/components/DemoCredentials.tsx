/** Green "Demo Credentials" notice — development builds only. */
export function DemoCredentials() {
  if (!import.meta.env.DEV) return null;
  return (
    <div className="mb-[18px] rounded-[10px] border border-notice-line bg-notice px-4 py-3 text-center">
      <p className="text-[13px] leading-[1.6] text-notice-foreground">
        <strong>Demo Credentials</strong> — Username: <strong>admin</strong> • Password: <strong>admin</strong>
      </p>
    </div>
  );
}
