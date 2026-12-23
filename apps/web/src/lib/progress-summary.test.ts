import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeProgress } from './progress-summary.ts';
import type { ProgressDocument } from './store.ts';
import type { CardState } from './scheduler.ts';

function cardState(due: string, reps: number): CardState {
  return {
    due,
    stability: 1,
    stabilityFast: 1,
    difficulty: 5,
    reps,
    lapses: 0,
    state: reps > 0 ? 2 : 0,
    lastReview: reps > 0 ? due : null,
    scheduledDays: 1,
    learningStep: 0,
    scheduleStatus: reps > 0 ? 'review' : 'new',
  };
}

test('summary reports remaining, due today, learned and next due time', () => {
  const document: ProgressDocument = {
    version: 1,
    cards: {
      overdue: cardState('2026-01-09T12:00:00.000Z', 1),
      earlierToday: cardState('2026-01-10T08:00:00.000Z', 1),
      laterToday: cardState('2026-01-10T18:00:00.000Z', 0),
      nextFuture: cardState('2026-01-12T00:00:00.000Z', 2),
      farFuture: cardState('2026-01-15T00:00:00.000Z', 0),
    },
    reviews: [],
  };

  const summary = summarizeProgress(document, '2026-01-10T12:00:00.000Z');
  assert.deepEqual(summary, {
    remaining: 2,
    dueToday: 2,
    learned: 3,
    nextDue: '2026-01-10T18:00:00.000Z',
  });
});

test('fresh store with unseen queued cards is not reported as zero', () => {
  const cardIds = Array.from({ length: 90 }, (_, index) => `card-${index + 1}`);
  const summary = summarizeProgress(
    { version: 1, cards: {}, reviews: [] },
    '2026-01-10T12:00:00.000Z',
    { cardIds },
  );
  assert.deepEqual(summary, {
    remaining: 90,
    dueToday: 90,
    learned: 0,
    nextDue: null,
  });
});

test('grading one unseen card decrements remaining and counts it as learned', () => {
  const cardIds = Array.from({ length: 90 }, (_, index) => `card-${index + 1}`);
  const summary = summarizeProgress(
    {
      version: 1,
      cards: {
        'card-1': cardState('2026-01-11T12:00:00.000Z', 1),
      },
      reviews: [],
    },
    '2026-01-10T12:00:00.000Z',
    { cardIds },
  );
  assert.deepEqual(summary, {
    remaining: 89,
    dueToday: 89,
    learned: 1,
    nextDue: '2026-01-11T12:00:00.000Z',
  });
});

test('empty progress has zero counts and no next due time', () => {
  const summary = summarizeProgress(
    { version: 1, cards: {}, reviews: [] },
    '2026-01-10T12:00:00.000Z',
  );
  assert.deepEqual(summary, {
    remaining: 0,
    dueToday: 0,
    learned: 0,
    nextDue: null,
  });
});
