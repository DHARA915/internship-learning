import { useEffect, useState } from 'react';
import type { ClockState } from '@/modules/attendance';

/** Seconds worked today, counting up every second while a session runs (the server's number is the starting point). */
export function useWorkedSeconds(clockState: ClockState | undefined, receivedAt: number) {
  const [now, setNow] = useState(() => Date.now());
  const running = clockState?.status === 'running';
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running, receivedAt]);
  if (!clockState) return 0;
  return running ? clockState.worked_seconds + Math.max(0, Math.floor((now - receivedAt) / 1000)) : clockState.worked_seconds;
}
