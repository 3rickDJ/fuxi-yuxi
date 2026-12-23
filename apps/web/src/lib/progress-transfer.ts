import type { ProgressDocument } from './store.ts';

export interface ProgressCounts {
  cards: number;
  reviews: number;
}

function toDate(now: Date | string): Date {
  const date = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid export date: ${String(now)}`);
  }
  return date;
}

export function exportFilename(now: Date | string = new Date()): string {
  const date = toDate(now);
  return `fuxi-yuxi-progress-${date.toISOString().slice(0, 10)}.json`;
}

export function countProgressEntries(
  document: ProgressDocument,
): ProgressCounts {
  return {
    cards: Object.keys(document.cards).length,
    reviews: document.reviews.length,
  };
}

export function formatImportMessage(counts: ProgressCounts): string {
  return `导入成功：${counts.cards} 张卡片，${counts.reviews} 条复习记录`;
}
