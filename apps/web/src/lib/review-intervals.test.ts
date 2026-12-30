import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatInterval,
  previewGradeIntervals,
} from './review-intervals.ts';
import { scheduleCard } from './scheduler.ts';

const now = new Date('2026-01-01T00:00:00.000Z');

test('formatInterval renders Chinese minute, hour, day, month and year labels', () => {
  assert.equal(formatInterval(0), '现在');
  assert.equal(formatInterval(-1000), '现在');
  assert.equal(formatInterval(60_000), '1 分钟');
  assert.equal(formatInterval(15 * 60_000), '15 分钟');
  assert.equal(formatInterval(2 * 60 * 60_000), '2 小时');
  assert.equal(formatInterval(3 * 24 * 60 * 60_000), '3 天');
  assert.equal(formatInterval(90 * 24 * 60 * 60_000), '3 个月');
  assert.equal(formatInterval(730 * 24 * 60 * 60_000), '2 年');
});

test('formatInterval rejects non-finite durations', () => {
  assert.throws(() => formatInterval(Number.NaN), /finite/i);
  assert.throws(() => formatInterval(Number.POSITIVE_INFINITY), /finite/i);
});

test('previewGradeIntervals computes all four future intervals without persisting', async () => {
  const preview = await previewGradeIntervals(null, now, 'card-1');

  for (const grade of ['again', 'hard', 'good', 'easy'] as const) {
    const item = preview[grade];
    assert.equal(item.grade, grade);
    assert.ok(item.intervalMs > 0, `${grade} should have a positive interval`);
    assert.equal(item.label, formatInterval(item.intervalMs));
    assert.ok(Date.parse(item.due) > now.getTime(), `${grade} due should be future`);
  }

  assert.equal(preview.again.label, '1 分钟');
  assert.ok(preview.again.intervalMs < preview.hard.intervalMs);
  assert.ok(preview.hard.intervalMs < preview.good.intervalMs);
  assert.ok(preview.good.intervalMs < preview.easy.intervalMs);
});

test('previewGradeIntervals uses an existing state and leaves it untouched', async () => {
  const first = await scheduleCard(null, 'good', now, 'card-1');
  const before = JSON.stringify(first.state);
  const later = new Date('2026-01-02T00:00:00.000Z');

  const preview = await previewGradeIntervals(first.state, later, 'card-1');

  assert.equal(JSON.stringify(first.state), before);
  assert.equal(preview.again.grade, 'again');
  assert.ok(preview.good.intervalMs > 0);
  assert.equal(preview.good.label, formatInterval(preview.good.intervalMs));
});

test('previewGradeIntervals rejects an invalid preview time', async () => {
  await assert.rejects(
    previewGradeIntervals(null, 'not-a-date', 'card-1'),
    /Invalid preview time/i,
  );
});
