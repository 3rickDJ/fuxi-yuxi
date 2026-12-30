import { generateCards, type Card, type CardType, type LessonInput, type LessonVocabItem } from './cards.ts';
import { summarizeProgress } from './progress-summary.ts';
import type { CardState, ReviewLog } from './scheduler.ts';
import type { ProgressDocument, StorageLike } from './store.ts';

export type FrontKey = 'listen' | 'speak' | 'read' | 'write';

export interface FrontDefinition {
  key: FrontKey;
  label: string;
  shortLabel: string;
  name: string;
  href: string;
  emptyHint: string | null;
}

export const FRONTS: readonly FrontDefinition[] = [
  {
    key: 'listen',
    label: '听 · 听力',
    shortLabel: '听',
    name: '听力',
    href: '/review',
    emptyHint: null,
  },
  {
    key: 'speak',
    label: '说 · 口语',
    shortLabel: '说',
    name: '口语',
    href: '/voice',
    emptyHint: '跟读练习（口语）',
  },
  {
    key: 'read',
    label: '读 · 阅读',
    shortLabel: '读',
    name: '阅读',
    href: '/lessons',
    emptyHint: null,
  },
  {
    key: 'write',
    label: '写 · 写作',
    shortLabel: '写',
    name: '写作',
    href: '/lessons',
    emptyHint: null,
  },
];

export const EXPECTED_RETENTION = 0.9;
export const TONE_WEAK_THRESHOLD = 0.65;
export const CALIBRATION_STORAGE_KEY = 'fuxi-yuxi:calibration';
export const CALIBRATION_SESSION_SIZE = 10;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface RetentionMemoryState {
  stability: number;
  stabilityFast: number;
  difficulty: number;
}

export interface RetentionPredictor {
  forgettingCurve(memoryState: RetentionMemoryState, elapsedDays: number): number;
}

export interface RetentionEstimate {
  retention: number | null;
  expected: number;
  sampledCards: number;
}

export interface ProgressCardInfo {
  id: string;
  lessonId: string;
  type: CardType;
  front: FrontKey | null;
  hint: string;
  pinyin?: string;
  hanzi?: string;
}

export interface FrontLedgerRow extends FrontDefinition {
  due: number;
  storedDue: number;
  unseen: number;
  learned: number;
  total: number;
  strength: number | null;
  strengthSampled: number;
  lastPracticedAt: string | null;
  nextTask: string | null;
  nextCardId: string | null;
}

export interface DueForecast {
  today: number;
  tomorrow: number;
  dayAfter: number;
}

export interface SessionHistoryRow {
  day: string;
  reviews: number;
  again: number;
  hard: number;
  good: number;
  easy: number;
  remembered: number;
}

export interface CalibrationRow {
  predicted: number;
  actual: number;
  at: string;
}

export interface TonePair {
  first: number;
  second: number;
}

export interface TonePairCell {
  first: number;
  second: number;
  label: string;
  attempts: number;
  remembered: number;
  accuracy: number | null;
  weak: boolean;
}

export interface ToneGridRow {
  first: number;
  label: string;
  cells: TonePairCell[];
}

export interface ToneGrid {
  rows: ToneGridRow[];
  totalAttempts: number;
  dataAvailable: boolean;
}

const TONE_NAMES: Record<number, string> = {
  1: '一声',
  2: '二声',
  3: '三声',
  4: '四声',
  5: '轻声',
};

const TONE_MARKS: Record<string, number> = {
  ā: 1,
  á: 2,
  ǎ: 3,
  à: 4,
  ē: 1,
  é: 2,
  ě: 3,
  è: 4,
  ī: 1,
  í: 2,
  ǐ: 3,
  ì: 4,
  ō: 1,
  ó: 2,
  ǒ: 3,
  ò: 4,
  ū: 1,
  ú: 2,
  ǔ: 3,
  ù: 4,
  ǖ: 1,
  ǘ: 2,
  ǚ: 3,
  ǜ: 4,
};

function toDate(now: Date | string): Date {
  const date = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid metrics time: ${String(now)}`);
  }
  return date;
}

function utcDayStart(ms: number): number {
  const date = new Date(ms);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function frontForCard(card: { id: string; type: string }): FrontKey | null {
  const type = card.type.toLowerCase();
  const suffix = (card.id.split(':').pop() ?? '').toLowerCase();
  const marker = `${type} ${suffix}`;

  if (marker.includes('speak') || marker.includes('voice') || marker.includes('oral')) {
    return 'speak';
  }
  if (
    type === 'vocab-audio' ||
    suffix === 'vocab-audio' ||
    marker.includes('listen') ||
    marker.includes('audio')
  ) {
    return 'listen';
  }
  if (
    type === 'vocab-recognition' ||
    suffix === 'vocab-recognition' ||
    marker.includes('read')
  ) {
    return 'read';
  }
  if (
    type === 'vocab-recall' ||
    type === 'sentence-build' ||
    type === 'typed-fill' ||
    suffix === 'vocab-recall' ||
    suffix === 'sentence-build' ||
    suffix === 'typed-fill' ||
    marker.includes('write')
  ) {
    return 'write';
  }
  return null;
}

function buildCardHint(card: Card, vocab: LessonVocabItem | undefined): string {
  const front = frontForCard(card);
  if (front === 'listen') {
    return vocab?.hanzi ? `听音频选意思「${vocab.hanzi}」` : '听音频选意思';
  }
  if (front === 'speak') {
    return '跟读练习（口语）';
  }
  if (front === 'read') {
    const hanzi = vocab?.hanzi ?? card.prompt.text ?? card.answer.text;
    return `读汉字「${hanzi}」`;
  }
  if (front === 'write') {
    if (card.type === 'sentence-build') return `组句「${card.answer.text}」`;
    if (card.type === 'typed-fill') return `填空「${card.answer.text}」`;
    return `写汉字「${card.answer.text}」`;
  }
  return '';
}

export function buildCardInfos(lessons: readonly LessonInput[]): ProgressCardInfo[] {
  const infos: ProgressCardInfo[] = [];
  for (const lesson of lessons) {
    const vocabById = new Map(lesson.vocab.map((vocab) => [vocab.id, vocab]));
    for (const card of generateCards(lesson)) {
      const sourceId = card.id.split(':')[1] ?? '';
      const vocab = vocabById.get(sourceId);
      const info: ProgressCardInfo = {
        id: card.id,
        lessonId: card.lessonId,
        type: card.type,
        front: frontForCard(card),
        hint: buildCardHint(card, vocab),
      };
      if (vocab?.pinyin !== undefined) info.pinyin = vocab.pinyin;
      if (vocab?.hanzi !== undefined) info.hanzi = vocab.hanzi;
      infos.push(info);
    }
  }
  return infos;
}

function cardRetrievability(
  state: CardState,
  nowMs: number,
  model: RetentionPredictor | null | undefined,
): number | null {
  if (!model) return null;
  if (state.reps <= 0 || state.state === 0) return null;
  if (!state.lastReview) return null;
  if (!Number.isFinite(state.stability) || state.stability <= 0) return null;
  const lastMs = Date.parse(state.lastReview);
  if (!Number.isFinite(lastMs)) return null;
  const elapsedDays = Math.max(0, (nowMs - lastMs) / DAY_MS);
  try {
    const value = model.forgettingCurve(
      {
        stability: state.stability,
        stabilityFast: state.stabilityFast,
        difficulty: state.difficulty,
      },
      elapsedDays,
    );
    if (!Number.isFinite(value) || value < 0 || value > 1) return null;
    return value;
  } catch {
    return null;
  }
}

export function computeRetention(
  document: ProgressDocument,
  now: Date | string,
  model?: RetentionPredictor | null,
  filterIds?: ReadonlySet<string>,
): RetentionEstimate {
  const nowMs = toDate(now).getTime();
  let sum = 0;
  let count = 0;
  for (const [cardId, state] of Object.entries(document.cards)) {
    if (filterIds && !filterIds.has(cardId)) continue;
    const value = cardRetrievability(state, nowMs, model);
    if (value === null) continue;
    sum += value;
    count += 1;
  }
  return {
    retention: count > 0 ? sum / count : null,
    expected: EXPECTED_RETENTION,
    sampledCards: count,
  };
}

function storedCardFront(
  cardId: string,
  infoById: ReadonlyMap<string, ProgressCardInfo>,
): FrontKey | null {
  const info = infoById.get(cardId);
  if (info) return info.front;
  const suffix = cardId.split(':').pop() ?? '';
  return frontForCard({ id: cardId, type: suffix });
}

export function computeFrontLedger(
  document: ProgressDocument,
  cards: readonly ProgressCardInfo[],
  now: Date | string,
  model?: RetentionPredictor | null,
): FrontLedgerRow[] {
  const nowMs = toDate(now).getTime();
  const infoById = new Map(cards.map((card) => [card.id, card]));
  const storedEntries = Object.entries(document.cards);

  const reviewLastByFront = new Map<FrontKey, number>();
  for (const log of document.reviews) {
    const front = storedCardFront(log.cardId, infoById);
    if (!front) continue;
    const ms = Date.parse(log.review);
    if (!Number.isFinite(ms)) continue;
    const previous = reviewLastByFront.get(front);
    if (previous === undefined || ms > previous) reviewLastByFront.set(front, ms);
  }

  return FRONTS.map((front) => {
    const knownCards = cards.filter((card) => card.front === front.key);
    const knownIds = new Set(knownCards.map((card) => card.id));
    const unseen = knownCards.filter((card) => !(card.id in document.cards));

    let storedDue = 0;
    let learned = 0;
    let strengthSum = 0;
    let strengthSampled = 0;
    let lastPracticedMs = reviewLastByFront.get(front.key) ?? null;
    let dueCandidate: { cardId: string; dueMs: number } | null = null;

    for (const [cardId, state] of storedEntries) {
      if (storedCardFront(cardId, infoById) !== front.key) continue;
      const dueMs = Date.parse(state.due);
      if (Number.isFinite(dueMs) && dueMs <= nowMs) {
        storedDue += 1;
        if (
          !dueCandidate ||
          dueMs < dueCandidate.dueMs ||
          (dueMs === dueCandidate.dueMs && cardId < dueCandidate.cardId)
        ) {
          dueCandidate = { cardId, dueMs };
        }
      }
      if (state.reps > 0) learned += 1;
      const strength = cardRetrievability(state, nowMs, model);
      if (strength !== null) {
        strengthSum += strength;
        strengthSampled += 1;
      }
      if (state.lastReview) {
        const ms = Date.parse(state.lastReview);
        if (Number.isFinite(ms) && (lastPracticedMs === null || ms > lastPracticedMs)) {
          lastPracticedMs = ms;
        }
      }
    }

    let nextCardId: string | null = null;
    let nextTask: string | null = front.emptyHint;

    if (dueCandidate) {
      nextCardId = dueCandidate.cardId;
      nextTask = infoById.get(dueCandidate.cardId)?.hint || front.emptyHint;
    } else if (unseen.length > 0) {
      const firstUnseen = unseen[0]!;
      nextCardId = firstUnseen.id;
      nextTask = firstUnseen.hint || front.emptyHint;
    } else if (knownCards.length > 0) {
      let soonest: { cardId: string; dueMs: number } | null = null;
      for (const cardId of knownIds) {
        const state = document.cards[cardId];
        if (!state) continue;
        const dueMs = Date.parse(state.due);
        if (!Number.isFinite(dueMs)) continue;
        if (
          !soonest ||
          dueMs < soonest.dueMs ||
          (dueMs === soonest.dueMs && cardId < soonest.cardId)
        ) {
          soonest = { cardId, dueMs };
        }
      }
      if (soonest) {
        nextCardId = soonest.cardId;
        nextTask = infoById.get(soonest.cardId)?.hint || front.emptyHint;
      }
    }

    return {
      ...front,
      due: storedDue + unseen.length,
      storedDue,
      unseen: unseen.length,
      learned,
      total: knownCards.length,
      strength: strengthSampled > 0 ? strengthSum / strengthSampled : null,
      strengthSampled,
      lastPracticedAt:
        lastPracticedMs === null ? null : new Date(lastPracticedMs).toISOString(),
      nextTask,
      nextCardId,
    };
  });
}

export function computeDueForecast(
  document: ProgressDocument,
  cards: readonly ProgressCardInfo[],
  now: Date | string,
): DueForecast {
  const nowDate = toDate(now);
  const summary = summarizeProgress(document, nowDate, {
    cardIds: cards.map((card) => card.id),
  });

  const dayStartMs = utcDayStart(nowDate.getTime());
  const tomorrowStartMs = dayStartMs + DAY_MS;
  const dayAfterStartMs = tomorrowStartMs + DAY_MS;
  const tomorrowEndMs = dayAfterStartMs - 1;
  const dayAfterEndMs = dayAfterStartMs + DAY_MS - 1;

  let tomorrow = 0;
  let dayAfter = 0;
  for (const state of Object.values(document.cards)) {
    const dueMs = Date.parse(state.due);
    if (!Number.isFinite(dueMs)) continue;
    if (dueMs >= tomorrowStartMs && dueMs <= tomorrowEndMs) {
      tomorrow += 1;
    } else if (dueMs >= dayAfterStartMs && dueMs <= dayAfterEndMs) {
      dayAfter += 1;
    }
  }

  return { today: summary.dueToday, tomorrow, dayAfter };
}

export function computeStreakDays(
  reviews: readonly ReviewLog[],
  now: Date | string,
): number {
  const nowMs = toDate(now).getTime();
  const days = new Set<number>();
  for (const log of reviews) {
    const ms = Date.parse(log.review);
    if (!Number.isFinite(ms)) continue;
    days.add(utcDayStart(ms));
  }
  if (days.size === 0) return 0;

  const today = utcDayStart(nowMs);
  const yesterday = today - DAY_MS;
  let cursor: number;
  if (days.has(today)) {
    cursor = today;
  } else if (days.has(yesterday)) {
    cursor = yesterday;
  } else {
    return 0;
  }

  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return streak;
}

export function buildSessionHistory(
  reviews: readonly ReviewLog[],
  limit = 10,
): SessionHistoryRow[] {
  const byDay = new Map<string, SessionHistoryRow>();
  for (const log of reviews) {
    const ms = Date.parse(log.review);
    if (!Number.isFinite(ms)) continue;
    const day = new Date(utcDayStart(ms)).toISOString().slice(0, 10);
    let row = byDay.get(day);
    if (!row) {
      row = {
        day,
        reviews: 0,
        again: 0,
        hard: 0,
        good: 0,
        easy: 0,
        remembered: 0,
      };
      byDay.set(day, row);
    }
    row.reviews += 1;
    row[log.rating] += 1;
    if (log.rating !== 'again') row.remembered += 1;
  }
  return [...byDay.values()]
    .sort((left, right) => right.day.localeCompare(left.day))
    .slice(0, Math.max(0, limit));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCalibrationValue(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= CALIBRATION_SESSION_SIZE;
}

function normalizeCalibrationRow(value: unknown): CalibrationRow | null {
  if (!isPlainObject(value)) return null;
  const { predicted, actual, at } = value;
  if (!isCalibrationValue(predicted) || !isCalibrationValue(actual)) return null;
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) return null;
  return { predicted, actual, at };
}

export function parseCalibrationRows(text: string | null): CalibrationRow[] {
  if (text === null) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const rows: CalibrationRow[] = [];
  for (const item of raw) {
    const row = normalizeCalibrationRow(item);
    if (row) rows.push(row);
  }
  return rows;
}

export function serializeCalibrationRows(rows: readonly CalibrationRow[]): string {
  return JSON.stringify(
    rows.map((row) => ({
      predicted: row.predicted,
      actual: row.actual,
      at: row.at,
    })),
  );
}

export function appendCalibrationRow(
  rows: readonly CalibrationRow[],
  row: CalibrationRow,
): CalibrationRow[] {
  const normalized = normalizeCalibrationRow(row);
  if (!normalized) throw new Error('Invalid calibration row');
  return [...rows, normalized];
}

export function loadCalibrationRows(
  storage: StorageLike,
  key = CALIBRATION_STORAGE_KEY,
): CalibrationRow[] {
  return parseCalibrationRows(storage.getItem(key));
}

export function saveCalibrationRows(
  storage: StorageLike,
  rows: readonly CalibrationRow[],
  key = CALIBRATION_STORAGE_KEY,
): CalibrationRow[] {
  const serialized = serializeCalibrationRows(rows);
  const parsed = parseCalibrationRows(serialized);
  storage.setItem(key, serialized);
  return parsed;
}

export function computeLatestCalibrationActual(
  reviews: readonly ReviewLog[],
): number | null {
  if (reviews.length === 0) return null;
  const valid = reviews
    .map((log) => ({ log, ms: Date.parse(log.review) }))
    .filter((entry) => Number.isFinite(entry.ms))
    .sort((left, right) => left.ms - right.ms);
  if (valid.length === 0) return null;

  const latestDay = utcDayStart(valid[valid.length - 1]!.ms);
  const dayReviews = valid.filter(
    (entry) => utcDayStart(entry.ms) === latestDay,
  );
  if (dayReviews.length < CALIBRATION_SESSION_SIZE) return null;
  const last = dayReviews.slice(-CALIBRATION_SESSION_SIZE);
  return last.filter((entry) => entry.log.rating !== 'again').length;
}

export function tonePairFromPinyin(
  pinyin: string,
  hanzi?: string,
): TonePair | null {
  const normalized = pinyin.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized.endsWith('r')) return null;

  const tones: number[] = [];
  for (const character of normalized) {
    const tone = TONE_MARKS[character];
    if (tone !== undefined) tones.push(tone);
  }
  if (tones.length === 0) return null;

  const hanziCount = hanzi
    ? [...hanzi].filter((character) => /[\u4e00-\u9fff]/u.test(character)).length
    : 0;
  if (hanziCount >= 3 && tones.length < hanziCount) return null;
  if (tones.length >= 2) return { first: tones[0]!, second: tones[1]! };

  let syllables = hanziCount;
  if (syllables === 0) {
    const tokens = normalized.split(/[\s-]+/u).filter(Boolean);
    if (tokens.length >= 2) syllables = tokens.length;
  }
  if (syllables === 2) return { first: tones[0]!, second: 5 };
  return null;
}

export function tonePairLabel(first: number, second: number): string {
  return `${first}→${second === 5 ? '轻' : String(second)}`;
}

export function toneName(tone: number): string {
  return TONE_NAMES[tone] ?? String(tone);
}

export function computeToneGrid(
  document: ProgressDocument,
  cards: readonly ProgressCardInfo[],
): ToneGrid {
  const infoById = new Map(cards.map((card) => [card.id, card]));
  const counts = new Map<string, { attempts: number; remembered: number }>();
  let totalAttempts = 0;

  for (const log of document.reviews) {
    const info = infoById.get(log.cardId);
    if (!info || info.type !== 'vocab-audio' || !info.pinyin) continue;
    const pair = tonePairFromPinyin(info.pinyin, info.hanzi);
    if (!pair) continue;
    const key = `${pair.first}:${pair.second}`;
    let cell = counts.get(key);
    if (!cell) {
      cell = { attempts: 0, remembered: 0 };
      counts.set(key, cell);
    }
    cell.attempts += 1;
    totalAttempts += 1;
    if (log.rating !== 'again') cell.remembered += 1;
  }

  const rows: ToneGridRow[] = [1, 2, 3, 4].map((first) => ({
    first,
    label: toneName(first),
    cells: [1, 2, 3, 4, 5].map((second) => {
      const data = counts.get(`${first}:${second}`) ?? {
        attempts: 0,
        remembered: 0,
      };
      const accuracy = data.attempts > 0 ? data.remembered / data.attempts : null;
      return {
        first,
        second,
        label: tonePairLabel(first, second),
        attempts: data.attempts,
        remembered: data.remembered,
        accuracy,
        weak: accuracy !== null && accuracy < TONE_WEAK_THRESHOLD,
      };
    }),
  }));

  return {
    rows,
    totalAttempts,
    dataAvailable: totalAttempts > 0,
  };
}

export function formatRelativeDay(
  iso: string | null | undefined,
  now: Date | string,
): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  const nowMs = toDate(now).getTime();
  const dayDiff = Math.round((utcDayStart(nowMs) - utcDayStart(ms)) / DAY_MS);
  if (dayDiff < 0) return iso.slice(0, 10);
  if (dayDiff === 0) return '今天';
  if (dayDiff === 1) return '昨天';
  if (dayDiff <= 30) return `${dayDiff} 天前`;
  return iso.slice(0, 10);
}

export function formatPercent(ratio: number | null): string {
  if (ratio === null || !Number.isFinite(ratio)) return '—';
  return `${Math.round(ratio * 100)}%`;
}

export function hasAnyProgress(document: ProgressDocument): boolean {
  return Object.keys(document.cards).length > 0 || document.reviews.length > 0;
}
