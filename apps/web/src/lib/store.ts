import { scheduleCard } from './scheduler.ts';
import type { CardState, Grade, ReviewLog } from './scheduler.ts';

export const PROGRESS_VERSION = 1;
export const DEFAULT_STORAGE_KEY = 'fuxi-yuxi:progress';

export interface ProgressDocument {
  version: number;
  cards: Record<string, CardState>;
  reviews: ReviewLog[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface DueCard {
  cardId: string;
  state: CardState;
}

export interface ProgressStore {
  getDocument(): ProgressDocument;
  load(): ProgressDocument;
  save(): void;
  grade(
    cardId: string,
    rating: Grade,
    now: Date | string,
  ): Promise<{ state: CardState; log: ReviewLog }>;
  dueCards(now: Date | string): DueCard[];
  exportJson(): string;
  importJson(text: string): ProgressDocument;
}

export interface StoreOptions {
  key?: string;
}

const CARD_STATE_KEYS = [
  'due',
  'stability',
  'stabilityFast',
  'difficulty',
  'reps',
  'lapses',
  'state',
  'lastReview',
  'scheduledDays',
  'learningStep',
  'scheduleStatus',
] as const;

const REVIEW_LOG_KEYS = [
  'cardId',
  'rating',
  'fsrsRating',
  'state',
  'due',
  'lastReview',
  'review',
  'stability',
  'stabilityFast',
  'difficulty',
  'scheduledDays',
  'learningStep',
  'scheduleStatus',
] as const;

const GRADES = new Set(['again', 'hard', 'good', 'easy']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(message: string): never {
  throw new Error(`Invalid progress JSON: ${message}`);
}

function requireExactKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
  path: string,
): void {
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) {
      fail(`${path}: unknown property "${key}"`);
    }
  }
  for (const key of keys) {
    if (!(key in value)) {
      fail(`${path}: missing required property "${key}"`);
    }
  }
}

function readNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(`${path}: expected a finite number`);
  }
  return value;
}

function readNonNegativeInteger(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    fail(`${path}: expected a non-negative integer`);
  }
  return value;
}

function readState(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 3) {
    fail(`${path}: expected an FSRS state 0..3`);
  }
  return value;
}

function readDateString(value: unknown, path: string): string {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    fail(`${path}: expected an ISO date string`);
  }
  return value;
}

function readNullableDateString(value: unknown, path: string): string | null {
  if (value === null) return null;
  return readDateString(value, path);
}

function readNonEmptyString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    fail(`${path}: expected a non-empty string`);
  }
  return value;
}

function readGrade(value: unknown, path: string): Grade {
  if (typeof value !== 'string' || !GRADES.has(value)) {
    fail(`${path}: expected one of again, hard, good, easy`);
  }
  return value as Grade;
}

function parseCardState(value: unknown, path: string): CardState {
  if (!isPlainObject(value)) fail(`${path}: expected a card state object`);
  requireExactKeys(value, CARD_STATE_KEYS, path);
  return {
    due: readDateString(value.due, `${path}.due`),
    stability: readNumber(value.stability, `${path}.stability`),
    stabilityFast: readNumber(value.stabilityFast, `${path}.stabilityFast`),
    difficulty: readNumber(value.difficulty, `${path}.difficulty`),
    reps: readNonNegativeInteger(value.reps, `${path}.reps`),
    lapses: readNonNegativeInteger(value.lapses, `${path}.lapses`),
    state: readState(value.state, `${path}.state`),
    lastReview: readNullableDateString(value.lastReview, `${path}.lastReview`),
    scheduledDays: readNumber(value.scheduledDays, `${path}.scheduledDays`),
    learningStep: readNonNegativeInteger(value.learningStep, `${path}.learningStep`),
    scheduleStatus: readNonEmptyString(value.scheduleStatus, `${path}.scheduleStatus`),
  };
}

function parseReviewLog(value: unknown, path: string): ReviewLog {
  if (!isPlainObject(value)) fail(`${path}: expected a review log object`);
  requireExactKeys(value, REVIEW_LOG_KEYS, path);
  const fsrsRating = readNonNegativeInteger(value.fsrsRating, `${path}.fsrsRating`);
  if (fsrsRating < 1 || fsrsRating > 4) {
    fail(`${path}.fsrsRating: expected a rating 1..4`);
  }
  return {
    cardId: readNonEmptyString(value.cardId, `${path}.cardId`),
    rating: readGrade(value.rating, `${path}.rating`),
    fsrsRating,
    state: readState(value.state, `${path}.state`),
    due: readDateString(value.due, `${path}.due`),
    lastReview: readNullableDateString(value.lastReview, `${path}.lastReview`),
    review: readDateString(value.review, `${path}.review`),
    stability: readNumber(value.stability, `${path}.stability`),
    stabilityFast: readNumber(value.stabilityFast, `${path}.stabilityFast`),
    difficulty: readNumber(value.difficulty, `${path}.difficulty`),
    scheduledDays: readNumber(value.scheduledDays, `${path}.scheduledDays`),
    learningStep: readNonNegativeInteger(value.learningStep, `${path}.learningStep`),
    scheduleStatus: readNonEmptyString(value.scheduleStatus, `${path}.scheduleStatus`),
  };
}

function parseProgressDocument(text: string): ProgressDocument {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    fail(`corrupted JSON (${detail})`);
  }

  if (!isPlainObject(raw)) fail('expected a progress document object');
  requireExactKeys(raw, ['version', 'cards', 'reviews'], 'document');
  if (raw.version !== PROGRESS_VERSION) {
    fail(
      `unsupported progress version ${JSON.stringify(raw.version)}; expected ${PROGRESS_VERSION}`,
    );
  }
  if (!isPlainObject(raw.cards)) fail('cards: expected an object');
  if (!Array.isArray(raw.reviews)) fail('reviews: expected an array');

  const cards: Record<string, CardState> = {};
  for (const [cardId, value] of Object.entries(raw.cards)) {
    if (cardId.length === 0) fail('cards: ids must be non-empty strings');
    cards[cardId] = parseCardState(value, `cards["${cardId}"]`);
  }

  const reviews = raw.reviews.map((value, index) =>
    parseReviewLog(value, `reviews[${index}]`),
  );

  return { version: PROGRESS_VERSION, cards, reviews };
}

function emptyDocument(): ProgressDocument {
  return { version: PROGRESS_VERSION, cards: {}, reviews: [] };
}

function cloneCardState(state: CardState): CardState {
  return { ...state };
}

function cloneDocument(document: ProgressDocument): ProgressDocument {
  const cards: Record<string, CardState> = {};
  for (const [cardId, state] of Object.entries(document.cards)) {
    cards[cardId] = cloneCardState(state);
  }
  return {
    version: document.version,
    cards,
    reviews: document.reviews.map((log) => ({ ...log })),
  };
}

function serialize(document: ProgressDocument): string {
  return JSON.stringify(document, null, 2);
}

function normalizeNow(now: Date | string): Date {
  const date = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid review time: ${String(now)}`);
  }
  return date;
}

export function createStore(
  storage: StorageLike,
  options: StoreOptions = {},
): ProgressStore {
  const key = options.key ?? DEFAULT_STORAGE_KEY;
  let document: ProgressDocument = emptyDocument();

  function load(): ProgressDocument {
    const text = storage.getItem(key);
    document = text === null ? emptyDocument() : parseProgressDocument(text);
    return cloneDocument(document);
  }

  function persist(next: ProgressDocument): void {
    storage.setItem(key, serialize(next));
  }

  function save(): void {
    persist(document);
  }

  function getDocument(): ProgressDocument {
    return cloneDocument(document);
  }

  async function grade(
    cardId: string,
    rating: Grade,
    now: Date | string,
  ): Promise<{ state: CardState; log: ReviewLog }> {
    if (typeof cardId !== 'string' || cardId.length === 0) {
      throw new Error('cardId must be a non-empty string');
    }
    const nowDate = normalizeNow(now);
    const current = document.cards[cardId] ?? null;
    const result = await scheduleCard(current, rating, nowDate, cardId);
    const nextCards = { ...document.cards, [cardId]: result.state };
    const next: ProgressDocument = {
      version: PROGRESS_VERSION,
      cards: nextCards,
      reviews: [...document.reviews, result.log],
    };
    persist(next);
    document = next;
    return {
      state: cloneCardState(result.state),
      log: { ...result.log },
    };
  }

  function dueCards(now: Date | string): DueCard[] {
    const nowMs = normalizeNow(now).getTime();
    return Object.entries(document.cards)
      .map(([cardId, state]) => ({
        cardId,
        state,
        dueMs: Date.parse(state.due),
      }))
      .filter((entry) => entry.dueMs <= nowMs)
      .sort((a, b) => {
        if (a.dueMs !== b.dueMs) return a.dueMs - b.dueMs;
        if (a.cardId < b.cardId) return -1;
        if (a.cardId > b.cardId) return 1;
        return 0;
      })
      .map(({ cardId, state }) => ({
        cardId,
        state: cloneCardState(state),
      }));
  }

  function exportJson(): string {
    return serialize(document);
  }

  function importJson(text: string): ProgressDocument {
    const next = parseProgressDocument(text);
    persist(next);
    document = next;
    return cloneDocument(document);
  }

  load();

  return {
    getDocument,
    load,
    save,
    grade,
    dueCards,
    exportJson,
    importJson,
  };
}
