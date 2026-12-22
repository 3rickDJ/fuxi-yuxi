import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScheduler, scheduleCard } from './scheduler.ts';

const now = new Date('2026-01-01T00:00:00.000Z');

test('createScheduler builds the FSRS-7 scheduler with fuzzing disabled', async () => {
  const scheduler = await createScheduler();
  assert.equal(typeof scheduler.review, 'function');
  assert.equal(scheduler.config.enableFuzz, false);
  assert.equal(scheduler.config.enableShortTerm, true);
});

test('a new card graded good becomes due in the future', async () => {
  const result = await scheduleCard(null, 'good', now, 'card-1');
  const dueMs = Date.parse(result.state.due);

  assert.ok(dueMs > now.getTime());
  assert.ok(dueMs - now.getTime() > 24 * 60 * 60 * 1000);
  assert.equal(result.state.reps, 1);
  assert.equal(result.state.lapses, 0);
  assert.equal(result.state.lastReview, now.toISOString());
  assert.equal(result.log.cardId, 'card-1');
  assert.equal(result.log.rating, 'good');
  assert.equal(result.log.review, now.toISOString());
});

test('again keeps the card short compared with good', async () => {
  const good = await scheduleCard(null, 'good', now, 'card-1');
  const again = await scheduleCard(null, 'again', now, 'card-1');
  const goodInterval = Date.parse(good.state.due) - now.getTime();
  const againInterval = Date.parse(again.state.due) - now.getTime();

  assert.ok(againInterval > 0);
  assert.ok(againInterval < goodInterval);
  assert.ok(againInterval <= 60 * 60 * 1000);
});

test('a lapse increments lapses', async () => {
  const first = await scheduleCard(null, 'good', now, 'card-1');
  const firstDue = new Date(first.state.due);
  const lapsed = await scheduleCard(first.state, 'again', firstDue, 'card-1');

  assert.equal(lapsed.state.lapses, 1);
  assert.ok(Date.parse(lapsed.state.due) > firstDue.getTime());
});

test('same state, grade and now produce identical results', async () => {
  const first = await scheduleCard(null, 'good', now, 'card-1');
  const later = new Date(first.state.due);
  const runA = await scheduleCard(first.state, 'hard', later, 'card-1');
  const runB = await scheduleCard(first.state, 'hard', later, 'card-1');

  assert.deepEqual(runA, runB);
  assert.equal(JSON.stringify(runA), JSON.stringify(runB));
});
