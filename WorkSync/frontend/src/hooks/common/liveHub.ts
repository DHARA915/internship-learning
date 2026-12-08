import { env } from '@/config/env';
import type { LiveTopic } from '@/constants/liveTopics';

type Listener = () => void;

/**
 * One live-update stream (Server-Sent Events) for the whole tab. Browsers allow only 6 connections to a site, and a stream
 * holds one for as long as the page is open, so a stream per widget (or per tab) used up all of them and ordinary requests
 * waited until "Network error". Widgets subscribe to topics here; the hub keeps a single connection open for the topics
 * somebody follows, reopens it when that set changes, and closes it when nobody does. The browser reconnects by itself
 * after a drop.
 */
const listeners = new Map<LiveTopic, Set<Listener>>();
let source: EventSource | null = null;
let openFor = '';
let timer: ReturnType<typeof setTimeout> | undefined;

function sync() {
  const topics = [...listeners.keys()].sort().join(',');
  if (topics === openFor) return;
  source?.close();
  source = null;
  openFor = topics;
  if (!topics || typeof EventSource === 'undefined') return;
  const next = new EventSource(`${env.VITE_API_BASE_URL}/live?topics=${topics}`, { withCredentials: true });
  next.addEventListener('change', (event) => {
    try {
      const { topic } = JSON.parse((event as MessageEvent<string>).data) as { topic: LiveTopic };
      listeners.get(topic)?.forEach((listener) => listener());
    } catch { /* a malformed event is ignored */ }
  });
  source = next;
}

/** Calls `fn` whenever someone changes something on `topic`. Returns the way to stop. */
export function subscribeLive(topic: LiveTopic, listener: Listener): () => void {
  const set = listeners.get(topic) ?? new Set<Listener>();
  set.add(listener);
  listeners.set(topic, set);
  // Several widgets mounting together share one connection.
  clearTimeout(timer);
  timer = setTimeout(sync, 0);
  return () => {
    set.delete(listener);
    if (!set.size) listeners.delete(topic);
    clearTimeout(timer);
    timer = setTimeout(sync, 0);
  };
}
