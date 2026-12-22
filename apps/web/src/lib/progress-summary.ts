import type { ProgressDocument } from './store.ts';

export interface ProgressSummary {
  remaining: number;
  dueToday: number;
  learned: number;
  nextDue: string | null;
}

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
): ProgressSummary {
  const nowDate = normalizeDate(now);
  const nowMs = nowDate.getTime();
  const dayStartMs = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate(),
  );
  const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000 - 1;

  let remaining = 0;
  let dueToday = 0;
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
