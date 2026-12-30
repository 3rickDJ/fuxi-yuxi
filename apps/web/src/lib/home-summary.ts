import { summarizeProgress } from './progress-summary.ts';
import {
  computeFrontLedger,
  computeRetention,
  computeStreakDays,
  formatRelativeDay,
  type FrontKey,
  type ProgressCardInfo,
  type RetentionPredictor,
} from './progress-metrics.ts';
import type { ProgressDocument } from './store.ts';

export interface SessionPlanSegment {
  key: FrontKey;
  label: string;
  minutes: number;
}

export const SESSION_PLAN: readonly SessionPlanSegment[] = [
  { key: 'listen', label: '听', minutes: 5 },
  { key: 'speak', label: '说', minutes: 4 },
  { key: 'read', label: '读', minutes: 4 },
  { key: 'write', label: '写', minutes: 2 },
];

export const SESSION_PLAN_TOTAL_MINUTES = 15;

export interface HomeFrontRow {
  key: FrontKey;
  label: string;
  shortLabel: string;
  name: string;
  href: string;
  due: number;
  nextTask: string | null;
  lastPracticedAt: string | null;
  lastPracticedLabel: string;
}

export interface HomeSummary {
  empty: boolean;
  dueToday: number;
  remaining: number;
  learned: number;
  retention: number | null;
  expectedRetention: number;
  retentionSampledCards: number;
  streakDays: number;
  fronts: HomeFrontRow[];
}

export function summarizeHome(
  document: ProgressDocument,
  cards: readonly ProgressCardInfo[],
  now: Date | string,
  model?: RetentionPredictor | null,
): HomeSummary {
  const counts = summarizeProgress(document, now, {
    cardIds: cards.map((card) => card.id),
  });
  const retention = computeRetention(document, now, model);
  const ledger = computeFrontLedger(document, cards, now, model);

  const fronts: HomeFrontRow[] = ledger.map((row) => ({
    key: row.key,
    label: row.label,
    shortLabel: row.shortLabel,
    name: row.name,
    href: row.href,
    due: row.due,
    nextTask: row.nextTask,
    lastPracticedAt: row.lastPracticedAt,
    lastPracticedLabel: row.lastPracticedAt
      ? formatRelativeDay(row.lastPracticedAt, now)
      : '—',
  }));

  return {
    empty:
      Object.keys(document.cards).length === 0 && document.reviews.length === 0,
    dueToday: counts.dueToday,
    remaining: counts.remaining,
    learned: counts.learned,
    retention: retention.retention,
    expectedRetention: retention.expected,
    retentionSampledCards: retention.sampledCards,
    streakDays: computeStreakDays(document.reviews, now),
    fronts,
  };
}
