import { useContext, useEffect, useState } from 'react';
import { notifyManager, QueryClientContext } from '@tanstack/react-query';

/**
 * Keeps what a record looked like while the next one loads, so stepping from one to the other never shows a loader or an empty space in between. `keep` it when the
 * person steps; `kept` is it until every query of the new record has its first answer (also those that only start after another one), then null. A record that is
 * already loaded takes its place at once.
 */
export function useKeepUntilLoaded<View>(currentId: number | undefined) {
  const queryClient = useContext(QueryClientContext);
  const [previous, setPrevious] = useState<{ id: number; view: View; looks: number } | null>(null);
  const waiting = previous !== null;

  // Every time something is asked for or answered, look again. The look goes through React's state on purpose: it then happens after the answer has been rendered and
  // whatever that rendering needs (a list inside the record) has been asked for, never in the gap between the two.
  useEffect(() => {
    if (!waiting) return undefined;
    const look = () => setPrevious((shown) => shown && { ...shown, looks: shown.looks + 1 });
    // The first look is part of this same step, so a record with nothing to load is shown at once.
    look();
    return queryClient?.getQueryCache().subscribe(notifyManager.batchCalls(look));
  }, [waiting, currentId, queryClient]);

  const looks = previous?.looks ?? 0;
  useEffect(() => {
    if (looks > 0 && !queryClient?.isFetching({ type: 'active', predicate: (query) => query.state.status === 'pending' })) setPrevious(null);
  }, [looks, queryClient]);

  return {
    kept: previous && previous.id !== currentId ? previous : null,
    /** Stepping on again before the next one arrived still keeps the record that is on screen. */
    keep: (id: number, view: View) => setPrevious((shown) => shown ?? { id, view, looks: 0 }),
  };
}
