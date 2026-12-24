import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCareersLive } from '@/hooks/queries/careers/useCareerOpenings';

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  listeners = new Map<string, () => void>();
  closed = false;
  constructor(public url: string) { FakeEventSource.instances.push(this); }
  addEventListener(name: string, listener: () => void) { this.listeners.set(name, listener); }
  close() { this.closed = true; }
}

beforeEach(() => { FakeEventSource.instances = []; vi.stubGlobal('EventSource', FakeEventSource); });
afterEach(() => vi.unstubAllGlobals());

describe('useCareersLive', () => {
  it('follows the public live stream (no login) and reloads the openings when something changes', () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
    const { unmount } = renderHook(() => useCareersLive(), { wrapper });
    const [stream] = FakeEventSource.instances;
    expect(stream!.url).toMatch(/\/public\/recruitment\/live$/);
    stream!.listeners.get('change')!();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['careers'] });
    unmount();
    expect(stream!.closed).toBe(true);
  });
});
