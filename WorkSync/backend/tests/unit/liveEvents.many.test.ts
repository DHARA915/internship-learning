import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { liveEvents } from '../../src/utils/liveEvents.js';

/** A request / response pair that records what is written. */
function fake() {
  const req = new EventEmitter() as EventEmitter & { query: object };
  const written: string[] = [];
  const res = { writeHead: vi.fn(), write: vi.fn((s: string) => { written.push(s); return true; }) };
  return { req, res, written };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('liveEvents.streamMany (one stream, several topics)', () => {
  it('follows several topics on one stream and tags each event with its topic', async () => {
    const { req, res, written } = fake();
    liveEvents.streamMany(async () => ['shift_requests', 'policies'])(req as never, res as never, vi.fn());
    await tick();
    expect(res.writeHead).toHaveBeenCalledWith(200, expect.objectContaining({ 'Content-Type': 'text/event-stream' }));
    liveEvents.publish('shift_requests');
    liveEvents.publish('policies');
    liveEvents.publish('document_requests'); // not asked for
    expect(written.filter((item) => item.startsWith('event: change'))).toEqual([
      'event: change\ndata: {"topic":"shift_requests"}\n\n', 'event: change\ndata: {"topic":"policies"}\n\n',
    ]);
    req.emit('close');
    liveEvents.publish('shift_requests');
    expect(written.filter((item) => item.startsWith('event: change'))).toHaveLength(2); // nothing after the page closed it
  });

  it('opens nothing when the page was closed while permissions were checked, and passes errors on', async () => {
    const a = fake();
    liveEvents.streamMany(async () => { await tick(); return ['policies']; })(a.req as never, a.res as never, vi.fn());
    a.req.emit('close');
    await tick(); await tick();
    expect(a.res.writeHead).not.toHaveBeenCalled();
    const b = fake(); const next = vi.fn();
    liveEvents.streamMany(async () => { throw new Error('boom'); })(b.req as never, b.res as never, next);
    await tick();
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
