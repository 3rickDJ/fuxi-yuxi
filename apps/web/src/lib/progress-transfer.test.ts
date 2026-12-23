import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ProgressDocument } from './store.ts';
import {
  countProgressEntries,
  exportFilename,
  formatImportMessage,
} from './progress-transfer.ts';

test('export filename is dated in UTC ISO form', () => {
  assert.equal(
    exportFilename('2026-12-22T23:59:59.000Z'),
    'fuxi-yuxi-progress-2026-12-22.json',
  );
  assert.equal(
    exportFilename(new Date('2026-01-02T00:00:00.000Z')),
    'fuxi-yuxi-progress-2026-01-02.json',
  );
  assert.throws(() => exportFilename('not a date'), /Invalid export date/);
});

test('import confirmation counts cards and reviews', () => {
  const document = {
    version: 1,
    cards: { a: {}, b: {} },
    reviews: [{}, {}, {}],
  } as unknown as ProgressDocument;
  const counts = countProgressEntries(document);

  assert.deepEqual(counts, { cards: 2, reviews: 3 });
  assert.equal(formatImportMessage(counts), '导入成功：2 张卡片，3 条复习记录');
  assert.equal(
    formatImportMessage(
      countProgressEntries({ version: 1, cards: {}, reviews: [] }),
    ),
    '导入成功：0 张卡片，0 条复习记录',
  );
});
