export const CHECKLIST_PROGRESS_VERSION = 1;
export const CHECKLIST_PROGRESS_KEY = 'fuxi-yuxi:checklist-progress';

export interface ChecklistProgressDocument {
  version: number;
  done: string[];
}

export interface ChecklistStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(message: string): never {
  throw new Error(`Invalid checklist progress JSON: ${message}`);
}

function normalizeDone(ids: readonly string[]): string[] {
  return [...new Set(ids)].sort();
}

export function emptyChecklistProgress(): ChecklistProgressDocument {
  return { version: CHECKLIST_PROGRESS_VERSION, done: [] };
}

export function parseChecklistProgress(text: string | null): ChecklistProgressDocument {
  if (text === null) return emptyChecklistProgress();

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    fail(`corrupted JSON (${detail})`);
  }

  if (!isPlainObject(raw)) fail('expected a checklist progress object');
  for (const key of Object.keys(raw)) {
    if (key !== 'version' && key !== 'done') {
      fail(`unknown property "${key}"`);
    }
  }
  if (!('version' in raw)) fail('missing required property "version"');
  if (!('done' in raw)) fail('missing required property "done"');
  if (raw.version !== CHECKLIST_PROGRESS_VERSION) {
    fail(
      `unsupported checklist progress version ${JSON.stringify(raw.version)}; expected ${CHECKLIST_PROGRESS_VERSION}`,
    );
  }
  if (!Array.isArray(raw.done)) fail('done: expected an array');

  const done: string[] = [];
  for (const [index, value] of raw.done.entries()) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      fail(`done[${index}]: expected a non-empty string`);
    }
    done.push(value);
  }

  return { version: CHECKLIST_PROGRESS_VERSION, done: normalizeDone(done) };
}

export function serializeChecklistProgress(document: ChecklistProgressDocument): string {
  const normalized: ChecklistProgressDocument = {
    version: CHECKLIST_PROGRESS_VERSION,
    done: normalizeDone(document.done),
  };
  return JSON.stringify(normalized);
}

export function loadChecklistProgress(
  storage: ChecklistStorage,
  key = CHECKLIST_PROGRESS_KEY,
): ChecklistProgressDocument {
  return parseChecklistProgress(storage.getItem(key));
}

export function saveChecklistProgress(
  storage: ChecklistStorage,
  document: ChecklistProgressDocument,
  key = CHECKLIST_PROGRESS_KEY,
): ChecklistProgressDocument {
  const serialized = serializeChecklistProgress(document);
  const normalized = parseChecklistProgress(serialized);
  storage.setItem(key, serialized);
  return normalized;
}

export function isChecklistItemDone(
  document: ChecklistProgressDocument,
  itemId: string,
): boolean {
  return document.done.includes(itemId);
}

export function setChecklistItemDone(
  document: ChecklistProgressDocument,
  itemId: string,
  done: boolean,
): ChecklistProgressDocument {
  if (itemId.trim().length === 0) {
    throw new Error('itemId must be a non-empty string');
  }
  const next = done
    ? [...document.done, itemId]
    : document.done.filter((id) => id !== itemId);
  return { version: CHECKLIST_PROGRESS_VERSION, done: normalizeDone(next) };
}
