import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { cn } from '@/lib/utils';

/** "Seats held for 4:32". Turns red in the last minute; calls onExpire once at 0. */
export function HoldCountdown({ expiresAt, onExpire }: { expiresAt: number; onExpire?: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, expiresAt - now);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (left === 0) onExpire?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once when it reaches 0
  }, [left === 0]);

  const seconds = Math.ceil(left / 1000);
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const urgent = seconds <= 60;

  return (
    <div
      role="timer"
      aria-live={urgent ? 'polite' : 'off'}
      aria-label={`Seats held for ${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds`}
      className={cn('flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium', urgent ? 'bg-danger-soft text-danger' : 'bg-brand-soft text-brand')}
    >
      <Timer className="size-4 shrink-0" />
      <span>Seats held for</span>
      <span className="ml-auto text-lg font-extrabold tabular-nums">{text}</span>
    </div>
  );
}
