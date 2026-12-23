import type { ProgressDocument } from './store.ts';

export interface ProgressSummary {
  remaining: number;
  dueToday: number;
  learned: number;
  nextDue: string | null;
}

export interface ProgressSummaryOptions {
  /**
   * Card ids that make up the current lesson/session. Ids with no stored state
   * are unseen: the review session queues them immediately, so they count as
   * remaining and due today until they are first graded.
   */
  cardIds?: readonly string[];
}

/**
 * Progress counts as the learner faces them in a review session:
 * - remaining: cards available right now — stored states due at or before
 *   `now`, plus unseen queued cards (no stored state yet).
 * - dueToday: cards whose due time falls in the UTC day of `now`, plus unseen
 *   queued cards, which are queued inside that day.
 * - learned: stored states with reps > 0.
 * - nextDue: earliest stored due time after `now`; unseen cards are already
 *   due, so they never push nextDue into the future.
 */

function normalizeDate(now: Date | string): Date {
  const date = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid summary time: ${String(now)}`);
  }
  return date;
}

export function summarizeProgress(
  document: ProgressDocument,
  now: Date | string,
  options: ProgressSummaryOptions = {},
): ProgressSummary {
  const nowDate = normalizeDate(now);
  const nowMs = nowDate.getTime();
  const dayStartMs = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate(),
  );
  const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000 - 1;

  const unseenCount = options.cardIds
    ? options.cardIds.filter((cardId) => !(cardId in document.cards)).length
    : 0;

  let remaining = unseenCount;
  let dueToday = unseenCount;
  let learned = 0;
  let nextDueMs: number | null = null;

  for (const state of Object.values(document.cards)) {
    const dueMs = Date.parse(state.due);
    if (dueMs <= nowMs) remaining += 1;
    if (dueMs >= dayStartMs && dueMs <= dayEndMs) dueToday += 1;
    if (state.reps > 0) learned += 1;
    if (dueMs > nowMs && (nextDueMs === null || dueMs < nextDueMs)) {
      nextDueMs = dueMs;
    }
  }

  return {
    remaining,
    dueToday,
    learned,
    nextDue: nextDueMs === null ? null : new Date(nextDueMs).toISOString(),
  };
}
