import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, type StorageLike } from './store.ts';

interface MemoryStorage extends StorageLike {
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

const key = 'test-progress';
const now = new Date('2026-01-01T00:00:00.000Z');

test('grade persists card state and review log across reload', async () => {
  const storage = memoryStorage();
  const store = createStore(storage, { key });
  const result = await store.grade('card-1', 'good', now);

  assert.equal(result.log.cardId, 'card-1');
  assert.equal(result.log.rating, 'good');
  assert.equal(store.dueCards(new Date('2026-02-01T00:00:00.000Z')).length, 1);

  const reloaded = createStore(storage, { key });
  assert.deepEqual(reloaded.getDocument(), store.getDocument());
  assert.deepEqual(reloaded.getDocument().cards['card-1'], result.state);
  assert.equal(reloaded.getDocument().reviews.length, 1);
  assert.equal(reloaded.exportJson(), store.exportJson());
});

test('dueCards returns only due cards ordered by due time then id', async () => {
  const storage = memoryStorage();
  const store = createStore(storage, { key });

  await store.grade('card-a', 'good', now);
  await store.grade('card-b', 'again', now);
  await store.grade('card-c', 'hard', now);
  await store.grade('card-d', 'good', now);
  await store.grade('card-e', 'good', now);

  const allDue = store.dueCards(new Date('2026-02-01T00:00:00.000Z'));
  assert.deepEqual(
    allDue.map((entry) => entry.cardId),
    ['card-b', 'card-c', 'card-a', 'card-d', 'card-e'],
  );

  const soon = store.dueCards(new Date(now.getTime() + 2 * 60 * 1000));
  assert.deepEqual(
    soon.map((entry) => entry.cardId),
    ['card-b'],
  );
});

test('export then import into another store is lossless', async () => {
  const store = createStore(memoryStorage(), { key });
  await store.grade('card-a', 'good', now);
  await store.grade('card-b', 'again', new Date(now.getTime() + 60_000));

  const exported = store.exportJson();
  const importedStorage = memoryStorage();
  const imported = createStore(importedStorage, { key });
  imported.importJson(exported);

  assert.equal(imported.exportJson(), exported);
  assert.deepEqual(imported.getDocument(), store.getDocument());
  assert.deepEqual(
    imported.dueCards(new Date('2026-02-01T00:00:00.000Z')),
    store.dueCards(new Date('2026-02-01T00:00:00.000Z')),
  );
  assert.equal(importedStorage.map.get(key), exported);
});

test('invalid imports throw clearly and leave state and storage untouched', async () => {
  const storage = memoryStorage();
  const store = createStore(storage, { key });
  await store.grade('card-a', 'good', now);
  const beforeJson = store.exportJson();
  const beforeDoc = store.getDocument();
  const beforeStorage = storage.map.get(key);

  const validCard = beforeDoc.cards['card-a'];
  const invalidCases: Array<[string, string, RegExp]> = [
    ['corrupted JSON', '{"version":1,', /JSON/i],
    [
      'wrong version',
      JSON.stringify({ version: 2, cards: {}, reviews: [] }),
      /version/i,
    ],
    [
      'unknown top-level property',
      JSON.stringify({ version: 1, cards: {}, reviews: [], extra: true }),
      /unknown|unexpected/i,
    ],
    [
      'missing card fields',
      JSON.stringify({
        version: 1,
        cards: { 'card-a': { due: now.toISOString() } },
        reviews: [],
      }),
      /card|missing|required|shape/i,
    ],
    [
      'malformed review',
      JSON.stringify({
        version: 1,
        cards: { 'card-a': validCard },
        reviews: [{ cardId: 'card-a' }],
      }),
      /review|missing|required|shape/i,
    ],
    [
      'partially bad cards object',
      JSON.stringify({
        version: 1,
        cards: { 'new-card': validCard, 'bad-card': {} },
        reviews: [],
      }),
      /card|missing|required|shape/i,
    ],
  ];

  for (const [name, text, messagePattern] of invalidCases) {
    assert.throws(
      () => store.importJson(text),
      messagePattern,
      `${name} should fail with a clear error`,
    );
    assert.equal(store.exportJson(), beforeJson, `${name} changed memory state`);
    assert.deepEqual(store.getDocument(), beforeDoc, `${name} changed document`);
    assert.equal(
      storage.map.get(key),
      beforeStorage,
      `${name} changed persisted state`,
    );
  }
});

test('createStore rejects corrupted persisted data', () => {
  const storage = memoryStorage({ [key]: 'not json' });
  assert.throws(() => createStore(storage, { key }), /JSON/i);
});
