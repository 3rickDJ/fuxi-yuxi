import type { CardState, Grade } from './scheduler.ts';
import { scheduleCard } from './scheduler.ts';

export interface IntervalPreview {
  grade: Grade;
  intervalMs: number;
  due: string;
  label: string;
}

const PREVIEW_GRADES: readonly Grade[] = ['again', 'hard', 'good', 'easy'];

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function formatInterval(intervalMs: number): string {
  if (!Number.isFinite(intervalMs)) {
    throw new Error('intervalMs must be a finite number');
  }
  if (intervalMs <= 0) return '现在';

  const minutes = intervalMs / MINUTE_MS;
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} 分钟`;

  const hours = intervalMs / HOUR_MS;
  if (hours < 24) return `${Math.max(1, Math.round(hours))} 小时`;

  const days = intervalMs / DAY_MS;
  if (days < 60) return `${Math.max(1, Math.round(days))} 天`;
  if (days < 365) return `${Math.max(1, Math.round(days / 30))} 个月`;
  return `${Math.max(1, Math.round(days / 365))} 年`;
}

function normalizeNow(now: Date | string): Date {
  const date = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid preview time: ${String(now)}`);
  }
  return date;
}

/**
 * Preview the next interval for every grade without touching persisted state.
 * The scheduler receives a clone of the card state; the store is never called.
 */
export async function previewGradeIntervals(
  state: CardState | null,
  now: Date | string,
  cardId: string,
): Promise<Record<Grade, IntervalPreview>> {
  const nowDate = normalizeNow(now);
  const stateClone = state === null ? null : { ...state };
  const entries = await Promise.all(
    PREVIEW_GRADES.map(async (grade) => {
      const result = await scheduleCard(
        stateClone === null ? null : { ...stateClone },
        grade,
        nowDate,
        cardId,
      );
      const intervalMs = Math.max(0, Date.parse(result.state.due) - nowDate.getTime());
      return [
        grade,
        {
          grade,
          intervalMs,
          due: result.state.due,
          label: formatInterval(intervalMs),
        },
      ] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<Grade, IntervalPreview>;
}
