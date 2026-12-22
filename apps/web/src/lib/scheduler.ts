import { DefaultScheduler, Rating } from 'ts-fsrs';
import type {
  DefaultSchedulerCard,
  DefaultSchedulerCardInput,
  DefaultSchedulerRevlog,
} from 'ts-fsrs';

export type Grade = 'again' | 'hard' | 'good' | 'easy';

export const GRADE_TO_RATING = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
} as const;

type GradeRating = (typeof GRADE_TO_RATING)[Grade];

export interface CardState {
  due: string;
  stability: number;
  stabilityFast: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview: string | null;
  scheduledDays: number;
  learningStep: number;
  scheduleStatus: string;
}

export interface ReviewLog {
  cardId: string;
  rating: Grade;
  fsrsRating: number;
  state: number;
  due: string;
  lastReview: string | null;
  review: string;
  stability: number;
  stabilityFast: number;
  difficulty: number;
  scheduledDays: number;
  learningStep: number;
  scheduleStatus: string;
}

export interface ScheduleResult {
  state: CardState;
  log: ReviewLog;
}

export async function createScheduler() {
  return DefaultScheduler({
    version: 'FSRS-7',
    enableFuzz: false,
  });
}

export type Scheduler = Awaited<ReturnType<typeof createScheduler>>;

let schedulerPromise: Promise<Scheduler> | undefined;

export function getScheduler(): Promise<Scheduler> {
  schedulerPromise ??= createScheduler();
  return schedulerPromise;
}

function toRating(grade: Grade): GradeRating {
  const rating = (GRADE_TO_RATING as Record<string, GradeRating | undefined>)[grade];
  if (rating === undefined) {
    throw new Error(`Unknown grade: ${String(grade)}`);
  }
  return rating;
}

function toDate(now: Date | string): Date {
  const date = now instanceof Date ? new Date(now.getTime()) : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid review time: ${String(now)}`);
  }
  return date;
}

function toCardState(card: DefaultSchedulerCard): CardState {
  return {
    due: card.dueAt.toISOString(),
    stability: card.stability,
    stabilityFast: card.stabilityFast,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: card.lastReviewAt ? card.lastReviewAt.toISOString() : null,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep,
    scheduleStatus: card.scheduleStatus,
  };
}

function toCardInput(state: CardState, cardId: string): DefaultSchedulerCardInput {
  const dueAt = new Date(state.due);
  const lastReviewAt = state.lastReview === null ? null : new Date(state.lastReview);
  if (Number.isNaN(dueAt.getTime())) {
    throw new Error(`Invalid card due date: ${state.due}`);
  }
  if (lastReviewAt !== null && Number.isNaN(lastReviewAt.getTime())) {
    throw new Error(`Invalid card lastReview date: ${state.lastReview}`);
  }

  return {
    cardId,
    dueAt,
    lastReviewAt,
    stability: state.stability,
    stabilityFast: state.stabilityFast,
    difficulty: state.difficulty,
    state: state.state,
    scheduleStatus: state.scheduleStatus,
    reps: state.reps,
    lapses: state.lapses,
    scheduledDays: state.scheduledDays,
    learningStep: state.learningStep,
  } as unknown as DefaultSchedulerCardInput;
}

function toReviewLog(log: DefaultSchedulerRevlog, grade: Grade): ReviewLog {
  return {
    cardId: String(log.cardId),
    rating: grade,
    fsrsRating: log.rating,
    state: log.state,
    due: log.dueAt.toISOString(),
    lastReview: log.lastReviewAt ? log.lastReviewAt.toISOString() : null,
    review: log.reviewTime.toISOString(),
    stability: log.stability,
    stabilityFast: log.stabilityFast,
    difficulty: log.difficulty,
    scheduledDays: log.scheduledDays,
    learningStep: log.learningStep,
    scheduleStatus: log.scheduleStatus,
  };
}

export function scheduleCardWith(
  scheduler: Scheduler,
  state: CardState | null,
  grade: Grade,
  now: Date | string,
  cardId = 'card',
): ScheduleResult {
  const rating = toRating(grade);
  const nowDate = toDate(now);
  const card =
    state === null
      ? scheduler.newCard({ now: nowDate, cardId })
      : toCardInput(state, cardId);
  const result = scheduler.review({ card, grade: rating, now: nowDate });
  return {
    state: toCardState(result.card),
    log: toReviewLog(result.revlog, grade),
  };
}

export async function scheduleCard(
  state: CardState | null,
  grade: Grade,
  now: Date | string,
  cardId = 'card',
): Promise<ScheduleResult> {
  const scheduler = await getScheduler();
  return scheduleCardWith(scheduler, state, grade, now, cardId);
}
