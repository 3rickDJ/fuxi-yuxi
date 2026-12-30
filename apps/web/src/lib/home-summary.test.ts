import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SESSION_PLAN,
  SESSION_PLAN_TOTAL_MINUTES,
  summarizeHome,
} from './home-summary.ts';
import {
  buildCardInfos,
  type RetentionPredictor,
} from './progress-metrics.ts';
import type { LessonInput } from './cards.ts';
import type { ProgressDocument } from './store.ts';
import type { CardState, ReviewLog } from './scheduler.ts';

function cardState(overrides: Partial<CardState> & { due: string }): CardState {
  return {
    due: overrides.due,
    stability: overrides.stability ?? 5,
    stabilityFast: overrides.stabilityFast ?? 5,
    difficulty: overrides.difficulty ?? 5,
    reps: overrides.reps ?? 1,
    lapses: overrides.lapses ?? 0,
    state: overrides.state ?? 2,
    lastReview:
      overrides.lastReview === undefined
        ? '2026-01-05T12:00:00.000Z'
        : overrides.lastReview,
    scheduledDays: overrides.scheduledDays ?? 5,
    learningStep: overrides.learningStep ?? 0,
    scheduleStatus: overrides.scheduleStatus ?? 'review',
  };
}

function reviewLog(
  cardId: string,
  review: string,
  rating: ReviewLog['rating'] = 'good',
): ReviewLog {
  return {
    cardId,
    rating,
    fsrsRating: rating === 'again' ? 1 : rating === 'hard' ? 2 : rating === 'good' ? 3 : 4,
    state: 2,
    due: '2026-01-20T00:00:00.000Z',
    lastReview: null,
    review,
    stability: 5,
    stabilityFast: 5,
    difficulty: 5,
    scheduledDays: 5,
    learningStep: 0,
    scheduleStatus: 'review',
  };
}

const lessonFixture: LessonInput = {
  id: 'lesson-test',
  cardRules: { version: 1 },
  vocab: [
    {
      id: 'v-music',
      hanzi: '音乐',
      pinyin: 'yīnyuè',
      english: 'music',
      spanish: 'música',
      audioRef: 'music.mp3',
    },
    {
      id: 'v-at',
      hanzi: '在',
      pinyin: 'zài',
      english: 'at',
      spanish: 'en',
      audioRef: null,
    },
  ],
  exercises: [
    {
      id: 'ex-build',
      type: 'sentence-build',
      instruction: { zh: '组句', en: 'Build' },
      items: [
        {
          id: 'i-build',
          prompt: '组句',
          tokens: ['他', '在'],
          answer: '他在',
          accepted: ['他在'],
        },
      ],
    },
    {
      id: 'ex-fill',
      type: 'typed-fill',
      instruction: { zh: '填空', en: 'Fill' },
      items: [
        {
          id: 'i-fill',
          prompt: '填空',
          answer: '在',
          accepted: ['在'],
        },
      ],
    },
  ],
};

const model: RetentionPredictor = { forgettingCurve: () => 0.8 };

test('session plan keeps 听 5′ · 说 4′ · 读 4′ · 写 2′ = 15 minutes in front order', () => {
  assert.deepEqual(
    SESSION_PLAN.map((segment) => [segment.label, segment.minutes]),
    [
      ['听', 5],
      ['说', 4],
      ['读', 4],
      ['写', 2],
    ],
  );
  assert.equal(SESSION_PLAN_TOTAL_MINUTES, 15);
});

test('fresh install reports its real empty state and unseen queued due counts', () => {
  const cards = buildCardInfos([lessonFixture]);
  const document: ProgressDocument = { version: 1, cards: {}, reviews: [] };
  const summary = summarizeHome(
    document,
    cards,
    '2026-01-10T12:00:00.000Z',
    model,
  );

  assert.equal(summary.empty, true);
  assert.equal(summary.learned, 0);
  assert.equal(summary.dueToday, 7);
  assert.equal(summary.retention, null);
  assert.equal(summary.expectedRetention, 0.9);
  assert.equal(summary.streakDays, 0);
  assert.deepEqual(
    summary.fronts.map((front) => [front.label, front.due]),
    [
      ['听 · 听力', 1],
      ['说 · 口语', 0],
      ['读 · 阅读', 2],
      ['写 · 写作', 4],
    ],
  );
  const listen = summary.fronts[0]!;
  assert.equal(listen.nextTask, '听音频选意思「音乐」');
  assert.equal(listen.lastPracticedLabel, '—');
  assert.equal(listen.href, '/review');
  const speak = summary.fronts[1]!;
  assert.equal(speak.nextTask, '跟读练习（口语）');
  assert.equal(speak.href, '/voice');
  assert.equal(summary.fronts[2]!.href, '/lessons');
});

test('home summary derives due, learned, retention, streak and last practiced from store', () => {
  const cards = buildCardInfos([lessonFixture]);
  const musicAudio = cards.find((card) => card.id.endsWith(':v-music:vocab-audio'))!;
  const musicRecall = cards.find((card) => card.id.endsWith(':v-music:vocab-recall'))!;
  const document: ProgressDocument = {
    version: 1,
    cards: {
      [musicAudio.id]: cardState({
        due: '2026-01-11T12:00:00.000Z',
        lastReview: '2026-01-09T10:00:00.000Z',
      }),
      [musicRecall.id]: cardState({
        due: '2026-01-10T11:00:00.000Z',
        lastReview: '2026-01-08T10:00:00.000Z',
      }),
    },
    reviews: [
      reviewLog(musicAudio.id, '2026-01-09T10:00:00.000Z', 'good'),
      reviewLog(musicRecall.id, '2026-01-08T10:00:00.000Z', 'again'),
    ],
  };
  const summary = summarizeHome(
    document,
    cards,
    '2026-01-10T12:00:00.000Z',
    model,
  );

  assert.equal(summary.empty, false);
  assert.equal(summary.learned, 2);
  assert.equal(summary.dueToday, 6);
  assert.equal(summary.remaining, 6);
  assert.equal(summary.retention, 0.8);
  assert.equal(summary.streakDays, 2);
  assert.equal(summary.fronts[0]!.due, 0);
  assert.equal(summary.fronts[0]!.lastPracticedLabel, '昨天');
  assert.equal(summary.fronts[0]!.nextTask, '听音频选意思「音乐」');
  assert.equal(summary.fronts[3]!.due, 4);
  assert.equal(summary.fronts[3]!.lastPracticedLabel, '2 天前');
  assert.equal(summary.fronts[3]!.nextTask?.startsWith('写汉字'), true);
});
