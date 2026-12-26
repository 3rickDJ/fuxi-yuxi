import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHECKLIST_PROGRESS_KEY,
  CHECKLIST_PROGRESS_VERSION,
  emptyChecklistProgress,
  isChecklistItemDone,
  loadChecklistProgress,
  parseChecklistProgress,
  saveChecklistProgress,
  serializeChecklistProgress,
  setChecklistItemDone,
  type ChecklistProgressDocument,
  type ChecklistStorage,
} from './checklist-progress.ts';

interface MemoryStorage extends ChecklistStorage {
  map: Map<string, string>;
}

function memoryStorage(initial: Record<string, string> = {}): MemoryStorage {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(key) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

test('checklist progress uses a small versioned key and document shape', () => {
  assert.equal(CHECKLIST_PROGRESS_KEY, 'fuxi-yuxi:checklist-progress');
  assert.equal(CHECKLIST_PROGRESS_VERSION, 1);
  assert.deepEqual(emptyChecklistProgress(), { version: 1, done: [] });
  assert.equal(
    serializeChecklistProgress({ version: 1, done: ['ex-17-5-item-1'] }),
    '{"version":1,"done":["ex-17-5-item-1"]}',
  );
});

test('empty or absent storage loads an empty checklist document', () => {
  assert.deepEqual(parseChecklistProgress(null), emptyChecklistProgress());
  assert.deepEqual(loadChecklistProgress(memoryStorage()), emptyChecklistProgress());
});

test('ticking and unticking items persists a sorted, deduplicated id list', () => {
  const storage = memoryStorage();
  let doc = loadChecklistProgress(storage);

  doc = setChecklistItemDone(doc, 'ex-17-5-item-2', true);
  doc = setChecklistItemDone(doc, 'ex-17-5-item-1', true);
  doc = setChecklistItemDone(doc, 'ex-17-5-item-1', true);
  saveChecklistProgress(storage, doc);

  assert.deepEqual(doc, {
    version: 1,
    done: ['ex-17-5-item-1', 'ex-17-5-item-2'],
  });
  assert.equal(
    storage.map.get(CHECKLIST_PROGRESS_KEY),
    '{"version":1,"done":["ex-17-5-item-1","ex-17-5-item-2"]}',
  );
  assert.equal(isChecklistItemDone(doc, 'ex-17-5-item-1'), true);
  assert.equal(isChecklistItemDone(doc, 'ex-17-5-item-3'), false);

  doc = setChecklistItemDone(doc, 'ex-17-5-item-1', false);
  saveChecklistProgress(storage, doc);

  assert.deepEqual(loadChecklistProgress(storage), {
    version: 1,
    done: ['ex-17-5-item-2'],
  });
});

test('unsupported versions and malformed documents are rejected', () => {
  assert.throws(
    () => parseChecklistProgress('{"version":2,"done":[]}'),
    /unsupported checklist progress version 2; expected 1/,
  );
  assert.throws(() => parseChecklistProgress('{"version":1,"done":["  "]}'));
  assert.throws(() => parseChecklistProgress('{"version":1,"done":[],"extra":true}'));
  assert.throws(() => parseChecklistProgress('{"version":1}'));
  assert.throws(() => parseChecklistProgress('not json'));
  assert.throws(() => parseChecklistProgress('[]'));

  const storage = memoryStorage({ [CHECKLIST_PROGRESS_KEY]: '{"version":2,"done":[]}' });
  assert.throws(() => loadChecklistProgress(storage));
});

test('checklist progress never reads or writes the review progress key', () => {
  const reviewDocument = '{"version":1,"cards":{},"reviews":[]}';
  const storage = memoryStorage({ 'fuxi-yuxi:progress': reviewDocument });

  const doc = setChecklistItemDone(emptyChecklistProgress(), 'ex-17-1-item-1', true);
  saveChecklistProgress(storage, doc);

  assert.equal(storage.map.get('fuxi-yuxi:progress'), reviewDocument);
  assert.equal(
    storage.map.get(CHECKLIST_PROGRESS_KEY),
    '{"version":1,"done":["ex-17-1-item-1"]}',
  );
});

test('save persists a normalized document returned to the caller', () => {
  const storage = memoryStorage();
  const saved = saveChecklistProgress(storage, {
    version: 1,
    done: ['b', 'a', 'b'],
  } as ChecklistProgressDocument);

  assert.deepEqual(saved, { version: 1, done: ['a', 'b'] });
  assert.deepEqual(loadChecklistProgress(storage), saved);
});
