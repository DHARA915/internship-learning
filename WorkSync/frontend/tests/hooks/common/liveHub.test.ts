import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class FakeEventSource {
  static all: FakeEventSource[] = [];
  closed = false;
  handlers: Record<string, ((event: MessageEvent<string>) => void)[]> = {};
  constructor(public url: string) { FakeEventSource.all.push(this); }
  addEventListener(type: string, callback: (event: MessageEvent<string>) => void) { (this.handlers[type] ??= []).push(callback); }
  close() { this.closed = true; }
  emit(topic: string) { this.handlers.change?.forEach((callback) => callback({ data: JSON.stringify({ topic }) } as MessageEvent<string>)); }
}
const flush = () => vi.advanceTimersByTimeAsync(5);
const open = () => FakeEventSource.all.filter((fakeEventSource) => !fakeEventSource.closed);

describe('live hub', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('EventSource', FakeEventSource); vi.resetModules(); FakeEventSource.all = []; });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('keeps one connection for every topic a tab follows, and tells each follower only about its topic', async () => {
    const { subscribeLive } = await import('@/hooks/common/liveHub');
    const shifts = vi.fn(), documents = vi.fn(), roster = vi.fn();
    subscribeLive('shift_requests', shifts); subscribeLive('document_requests', documents); subscribeLive('shift_roster', roster);
    await flush();
    expect(open()).toHaveLength(1);
    expect(open()[0]!.url).toMatch(/\/live\?topics=document_requests,shift_requests,shift_roster$/);
    open()[0]!.emit('shift_requests');
    expect([shifts.mock.calls.length, documents.mock.calls.length, roster.mock.calls.length]).toEqual([1, 0, 0]);
  });

  it('reopens (still one connection) when the followed topics change, and closes when nobody follows', async () => {
    const { subscribeLive } = await import('@/hooks/common/liveHub');
    const stopA = subscribeLive('policies', vi.fn());
    await flush();
    const first = open()[0]!;
    const stopB = subscribeLive('shift_requests', vi.fn());
    await flush();
    expect(first.closed).toBe(true);
    expect(open()).toHaveLength(1);
    expect(open()[0]!.url).toMatch(/topics=policies,shift_requests$/);
    stopA(); await flush();
    expect(open()[0]!.url).toMatch(/topics=shift_requests$/);
    stopB(); await flush();
    expect(open()).toHaveLength(0);
  });

  it('two followers of one topic share it; stopping one keeps the other', async () => {
    const { subscribeLive } = await import('@/hooks/common/liveHub');
    const mock = vi.fn(), currentMock = vi.fn();
    const stopA = subscribeLive('policies', mock); subscribeLive('policies', currentMock);
    await flush();
    stopA(); await flush();
    open()[0]!.emit('policies');
    expect([mock.mock.calls.length, currentMock.mock.calls.length]).toEqual([0, 1]);
    expect(FakeEventSource.all).toHaveLength(1);
  });
});
