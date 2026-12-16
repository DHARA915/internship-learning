/**
 * Temporary drafts of Create forms, kept in `sessionStorage`: closing a form (Escape, an outside click, ✕, Cancel) or refreshing the page leaves what was typed
 * in place, and only a successful save, a sign-out or closing the browser tab removes it. Nothing is sent to the server.
 */
const PREFIX = 'ws-draft';
const VERSION = 1;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

let owner = 'anon';
/** Whose drafts these are (the signed-in user's id); one person never sees another's draft on the same browser. */
export const setDraftOwner = (id: string | number | null) => { owner = id === null ? 'anon' : String(id); };

const storageKey = (key: string) => `${PREFIX}:${owner}:${key}`;
const storage = () => { try { return window.sessionStorage; } catch { return null; } };

/** Values safe to keep as text: files, functions and the fields a form lists in `omit` (passwords, uploads) are never stored. */
export function serializable(values: Record<string, unknown>, omit: readonly string[] = []): Record<string, unknown> {
  const kept: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(values)) {
    if (omit.includes(name) || typeof value === 'function' || value === undefined) continue;
    if (typeof File !== 'undefined' && value instanceof File) continue;
    if (typeof Blob !== 'undefined' && value instanceof Blob) continue;
    kept[name] = value;
  }
  return JSON.parse(JSON.stringify(kept, (_name, value) => (typeof File !== 'undefined' && value instanceof File ? undefined : value))) as Record<string, unknown>;
}

/** The same JSON whatever order the fields were added in, so two equal sets of values compare equal. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([name, inner]) => `${JSON.stringify(name)}:${stable(inner)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** A draft is only valid for the form's current fields: after a release changes them the old draft is ignored. */
const fieldsOf = (baseline: Record<string, unknown>, omit: readonly string[]) => Object.keys(baseline).filter((name) => !omit.includes(name)).sort().join(',');

const sameKind = (draftValue: unknown, baselineValue: unknown) => {
  if (Array.isArray(baselineValue)) return Array.isArray(draftValue);
  if (baselineValue === null || baselineValue === undefined) return draftValue === null || ['string', 'number', 'boolean'].includes(typeof draftValue) || Array.isArray(draftValue);
  return typeof draftValue === typeof baselineValue && !Array.isArray(draftValue);
};

/** The saved values of a form, or null when there is none, it is older than a day, or the form's fields have changed since. Only fields the form still has, of the same kind, come back. */
export function readDraft(key: string, baseline: Record<string, unknown>, omit: readonly string[] = []): Record<string, unknown> | null {
  try {
    const raw = storage()?.getItem(storageKey(key));
    if (!raw) return null;
    const saved = JSON.parse(raw) as { v?: number; savedAt?: number; fields?: string; values?: Record<string, unknown> };
    if (saved.v !== VERSION || !saved.values || typeof saved.savedAt !== 'number' || Date.now() - saved.savedAt > MAX_AGE_MS || saved.fields !== fieldsOf(baseline, omit)) {
      storage()?.removeItem(storageKey(key));
      return null;
    }
    const restored: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(saved.values)) {
      if (name in baseline && !omit.includes(name) && sameKind(value, baseline[name])) restored[name] = value;
    }
    return Object.keys(restored).length ? restored : null;
  } catch {
    return null;
  }
}

/**
 * Keeps what the person changed as the form's draft: only the fields that differ from the untouched form (`baseline`), so everything else keeps following the form's own
 * defaults (today's date, the record the form was opened for). The draft is removed when nothing differs.
 */
export function writeDraft(key: string, baseline: Record<string, unknown>, values: Record<string, unknown>, omit: readonly string[] = []) {
  try {
    const current = serializable(values, omit);
    const untouched = serializable(baseline, omit);
    const changed = Object.fromEntries(Object.entries(current).filter(([name, value]) => stable(value) !== stable(untouched[name])));
    if (!Object.keys(changed).length) { storage()?.removeItem(storageKey(key)); return; }
    storage()?.setItem(storageKey(key), JSON.stringify({ v: VERSION, savedAt: Date.now(), fields: fieldsOf(baseline, omit), values: changed }));
  } catch { /* storage full or blocked: the form simply has no draft */ }
}

export function clearDraft(key: string) {
  try { storage()?.removeItem(storageKey(key)); } catch { /* nothing to clear */ }
}

/** Every draft of every user in this tab (signing out). */
export function clearAllDrafts() {
  try {
    const session = storage();
    if (!session) return;
    for (const name of Object.keys(session).filter((entry) => entry.startsWith(`${PREFIX}:`))) session.removeItem(name);
  } catch { /* nothing to clear */ }
}
