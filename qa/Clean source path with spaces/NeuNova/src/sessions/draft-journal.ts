/** Small synchronous crash journal closes the debounce/page-suspend gap. Never contains credentials. */
const prefix = 'neunova-draft:';
export function journalDraft(sessionId: string, draft: string) {
  try {
    localStorage.setItem(prefix + sessionId, JSON.stringify({ draft, at: new Date().toISOString() }));
  } catch {
    /* IndexedDB/SQLite remains authoritative if localStorage is unavailable. */
  }
}
export function readDraftJournal(sessionId: string, updatedAt: string): string | undefined {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(prefix + sessionId) || 'null');
    if (
      value &&
      typeof value === 'object' &&
      'draft' in value &&
      'at' in value &&
      typeof value.draft === 'string' &&
      value.draft.length <= 20000 &&
      typeof value.at === 'string' &&
      value.at > updatedAt
    )
      return value.draft;
  } catch {
    /* Corrupt journal ignored, never execute it. */
  }
  return undefined;
}
export function clearDraftJournal(sessionId: string) {
  try {
    localStorage.removeItem(prefix + sessionId);
  } catch {
    /* Storage disabled. */
  }
}
