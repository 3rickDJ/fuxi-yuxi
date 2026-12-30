import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CALIBRATION_STORAGE_KEY,
  EXPECTED_RETENTION,
  FRONTS,
  TONE_WEAK_THRESHOLD,
  appendCalibrationRow,
  buildCardInfos,
  buildSessionHistory,
  computeDueForecast,
  computeFrontLedger,
  computeLatestCalibrationActual,
  computeRetention,
  computeStreakDays,
  computeToneGrid,
  formatRelativeDay,
  frontForCard,
  loadCalibrationRows,
  parseCalibrationRows,
  saveCalibrationRows,
  serializeCalibrationRows,
  tonePairFromPinyin,
  type ProgressCardInfo,
  type RetentionPredictor,
} from './progress-metrics.ts';
import { createScheduler, scheduleCardWith } from './scheduler.ts';
import type { LessonInput } from './cards.ts';
import type { ProgressDocument, StorageLike } from './store.ts';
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
  const fsrsRating =
    rating === 'again' ? 1 : rating === 'hard' ? 2 : rating === 'good' ? 3 : 4;
  return {
    cardId,
    rating,
    fsrsRating,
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

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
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

test('four fronts keep listening and speaking first with the approved routes', () => {
  assert.deepEqual(
    FRONTS.map((front) => ({
      key: front.key,
      label: front.label,
      href: front.href,
    })),
    [
      { key: 'listen', label: '听 · 听力', href: '/review' },
      { key: 'speak', label: '说 · 口语', href: '/voice' },
      { key: 'read', label: '读 · 阅读', href: '/lessons' },
      { key: 'write', label: '写 · 写作', href: '/lessons' },
    ],
  );
  assert.equal(frontForCard({ id: 'l:v:vocab-audio', type: 'vocab-audio' }), 'listen');
  assert.equal(frontForCard({ id: 'l:v:vocab-recognition', type: 'vocab-recognition' }), 'read');
  assert.equal(frontForCard({ id: 'l:v:vocab-recall', type: 'vocab-recall' }), 'write');
  assert.equal(frontForCard({ id: 'l:i:sentence-build', type: 'sentence-build' }), 'write');
  assert.equal(frontForCard({ id: 'l:i:typed-fill', type: 'typed-fill' }), 'write');
  assert.equal(frontForCard({ id: 'l:v:voice-drill', type: 'voice-drill' }), 'speak');
});

test('buildCardInfos maps generated cards to fronts and real next-task hints', () => {
  const infos = buildCardInfos([lessonFixture]);
  const bySuffix = (suffix: string) =>
    infos.find((info) => info.id.endsWith(`:${suffix}`));

  const audio = bySuffix('v-music:vocab-audio');
  assert.equal(audio?.front, 'listen');
  assert.equal(audio?.hint, '听音频选意思「音乐」');
  assert.equal(audio?.pinyin, 'yīnyuè');
  assert.equal(audio?.hanzi, '音乐');

  const recognition = bySuffix('v-music:vocab-recognition');
  assert.equal(recognition?.front, 'read');
  assert.equal(recognition?.hint, '读汉字「音乐」');

  const recall = bySuffix('v-music:vocab-recall');
  assert.equal(recall?.front, 'write');
  assert.equal(recall?.hint, '写汉字「音乐」');

  const build = bySuffix('i-build:sentence-build');
  assert.equal(build?.front, 'write');
  assert.equal(build?.hint, '组句「他在」');

  const fill = bySuffix('i-fill:typed-fill');
  assert.equal(fill?.front, 'write');
  assert.equal(fill?.hint, '填空「在」');

  assert.equal(bySuffix('v-at:vocab-audio'), undefined);
});

test('retention averages FSRS retrievability over reviewed cards and skips new cards', () => {
  const document: ProgressDocument = {
    version: 1,
    cards: {
      a: cardState({
        due: '2026-01-11T12:00:00.000Z',
        lastReview: '2026-01-10T12:00:00.000Z',
      }),
      b: cardState({
        due: '2026-01-12T12:00:00.000Z',
        lastReview: '2026-01-08T12:00:00.000Z',
      }),
      fresh: cardState({
        due: '2026-01-10T12:00:00.000Z',
        reps: 0,
        state: 0,
        lastReview: null,
      }),
    },
    reviews: [],
  };
  const elapsed: number[] = [];
  const model: RetentionPredictor = {
    forgettingCurve(_memory, elapsedDays) {
      elapsed.push(elapsedDays);
      return elapsedDays === 1 ? 0.9 : 0.7;
    },
  };

  const result = computeRetention(
    document,
    '2026-01-11T12:00:00.000Z',
    model,
  );
  assert.equal(result.expected, EXPECTED_RETENTION);
  assert.equal(result.sampledCards, 2);
  assert.ok(Math.abs((result.retention ?? 0) - 0.8) < 1e-9);
  assert.deepEqual(
    elapsed.sort((left, right) => left - right),
    [1, 3],
  );

  assert.equal(
    computeRetention({ version: 1, cards: {}, reviews: [] }, '2026-01-11T12:00:00.000Z', model)
      .retention,
    null,
  );
  assert.equal(
    computeRetention(document, '2026-01-11T12:00:00.000Z', null).retention,
    null,
  );
});

test('FSRS-7 model gives a finite retention estimate from a scheduled state', async () => {
  const scheduler = await createScheduler();
  const scheduled = scheduleCardWith(
    scheduler,
    null,
    'good',
    '2026-01-10T12:00:00.000Z',
    'card-1',
  );
  const model: RetentionPredictor = {
    forgettingCurve: (memoryState, elapsedDays) =>
      scheduler.model.forgettingCurve(memoryState as never, elapsedDays) as number,
  };
  const result = computeRetention(
    {
      version: 1,
      cards: { 'card-1': scheduled.state },
      reviews: [scheduled.log],
    },
    '2026-01-11T12:00:00.000Z',
    model,
  );
  assert.equal(result.sampledCards, 1);
  assert.ok(
    result.retention !== null &&
      Number.isFinite(result.retention) &&
      result.retention > 0 &&
      result.retention <= 1,
  );
});

test('front ledger derives due, learned, last practiced, strength and next task from real data', () => {
  const infos = buildCardInfos([lessonFixture]);
  const musicAudio = infos.find((info) => info.id.endsWith(':v-music:vocab-audio'))!;
  const musicRecall = infos.find((info) => info.id.endsWith(':v-music:vocab-recall'))!;
  const now = '2026-01-10T12:00:00.000Z';
  const document: ProgressDocument = {
    version: 1,
    cards: {
      [musicAudio.id]: cardState({
        due: '2026-01-10T10:00:00.000Z',
        lastReview: '2026-01-05T12:00:00.000Z',
      }),
      [musicRecall.id]: cardState({
        due: '2026-01-12T12:00:00.000Z',
        lastReview: '2026-01-09T12:00:00.000Z',
      }),
    },
    reviews: [
      reviewLog(musicAudio.id, '2026-01-09T09:00:00.000Z', 'good'),
      reviewLog(musicRecall.id, '2026-01-09T12:00:00.000Z', 'good'),
    ],
  };
  const model: RetentionPredictor = { forgettingCurve: () => 0.8 };
  const rows = computeFrontLedger(document, infos, now, model);
  assert.deepEqual(
    rows.map((row) => row.key),
    ['listen', 'speak', 'read', 'write'],
  );

  const listen = rows[0]!;
  assert.equal(listen.due, 1);
  assert.equal(listen.storedDue, 1);
  assert.equal(listen.unseen, 0);
  assert.equal(listen.learned, 1);
  assert.equal(listen.strength, 0.8);
  assert.equal(listen.lastPracticedAt, '2026-01-09T09:00:00.000Z');
  assert.equal(listen.nextTask, '听音频选意思「音乐」');

  const speak = rows[1]!;
  assert.equal(speak.due, 0);
  assert.equal(speak.learned, 0);
  assert.equal(speak.strength, null);
  assert.equal(speak.lastPracticedAt, null);
  assert.equal(speak.nextTask, '跟读练习（口语）');

  const read = rows[2]!;
  assert.equal(read.due, 2);
  assert.equal(read.unseen, 2);
  assert.equal(read.learned, 0);
  assert.equal(read.strength, null);

  const write = rows[3]!;
  assert.equal(write.due, 3);
  assert.equal(write.unseen, 3);
  assert.equal(write.learned, 1);
  assert.equal(write.lastPracticedAt, '2026-01-09T12:00:00.000Z');
  assert.ok(write.nextTask?.startsWith('写汉字'));
});

test('due forecast counts today from summary semantics and tomorrow/day after from due dates', () => {
  const cards = [
    { id: 'overdue', lessonId: 'l', type: 'vocab-audio', front: 'listen', hint: '' },
    { id: 'later-today', lessonId: 'l', type: 'vocab-audio', front: 'listen', hint: '' },
    { id: 'tomorrow', lessonId: 'l', type: 'vocab-audio', front: 'listen', hint: '' },
    { id: 'day-after', lessonId: 'l', type: 'vocab-audio', front: 'listen', hint: '' },
    { id: 'beyond', lessonId: 'l', type: 'vocab-audio', front: 'listen', hint: '' },
    { id: 'unseen-1', lessonId: 'l', type: 'vocab-recognition', front: 'read', hint: '' },
    { id: 'unseen-2', lessonId: 'l', type: 'vocab-recall', front: 'write', hint: '' },
  ] as ProgressCardInfo[];
  const document: ProgressDocument = {
    version: 1,
    cards: {
      overdue: cardState({ due: '2026-01-09T12:00:00.000Z' }),
      'later-today': cardState({ due: '2026-01-10T18:00:00.000Z' }),
      tomorrow: cardState({ due: '2026-01-11T08:00:00.000Z' }),
      'day-after': cardState({ due: '2026-01-12T23:00:00.000Z' }),
      beyond: cardState({ due: '2026-01-13T00:00:00.000Z' }),
    },
    reviews: [],
  };
  assert.deepEqual(
    computeDueForecast(document, cards, '2026-01-10T12:00:00.000Z'),
    { today: 3, tomorrow: 1, dayAfter: 1 },
  );
});

test('streak counts consecutive review days and stays forgiving until a full missed day', () => {
  const now = '2026-01-10T12:00:00.000Z';
  const logs = [
    reviewLog('c', '2026-01-08T10:00:00.000Z'),
    reviewLog('c', '2026-01-09T10:00:00.000Z'),
    reviewLog('c', '2026-01-10T09:00:00.000Z'),
  ];
  assert.equal(computeStreakDays(logs, now), 3);
  assert.equal(computeStreakDays(logs.slice(0, 2), now), 2);
  assert.equal(
    computeStreakDays(
      [reviewLog('c', '2026-01-08T10:00:00.000Z'), reviewLog('c', '2026-01-10T09:00:00.000Z')],
      now,
    ),
    1,
  );
  assert.equal(computeStreakDays([], now), 0);
});

test('session history groups reviews by UTC day with real rating counts', () => {
  const reviews = [
    reviewLog('c', '2026-01-09T10:00:00.000Z', 'good'),
    reviewLog('c', '2026-01-09T11:00:00.000Z', 'again'),
    reviewLog('c', '2026-01-10T08:00:00.000Z', 'good'),
    reviewLog('c', '2026-01-10T09:00:00.000Z', 'hard'),
    reviewLog('c', '2026-01-10T10:00:00.000Z', 'easy'),
    reviewLog('c', '2026-01-10T11:00:00.000Z', 'again'),
  ];
  const rows = buildSessionHistory(reviews);
  assert.deepEqual(rows, [
    {
      day: '2026-01-10',
      reviews: 4,
      again: 1,
      hard: 1,
      good: 1,
      easy: 1,
      remembered: 3,
    },
    {
      day: '2026-01-09',
      reviews: 2,
      again: 1,
      hard: 0,
      good: 1,
      easy: 0,
      remembered: 1,
    },
  ]);
  assert.equal(buildSessionHistory(reviews, 1).length, 1);
});

test('calibration actual is computed from the last 10 reviews of the latest day', () => {
  const older = reviewLog('c', '2026-01-09T10:00:00.000Z', 'again');
  const latest = Array.from({ length: 10 }, (_, index) =>
    reviewLog(
      'c',
      `2026-01-10T10:${String(index).padStart(2, '0')}:00.000Z`,
      index < 3 ? 'again' : 'good',
    ),
  );
  assert.equal(computeLatestCalibrationActual([]), null);
  assert.equal(computeLatestCalibrationActual(latest.slice(0, 9)), null);
  assert.equal(computeLatestCalibrationActual([older]), null);
  assert.equal(computeLatestCalibrationActual([...latest, older]), 7);
});

test('calibration storage parses, filters, appends and round-trips rows', () => {
  const storage = memoryStorage();
  const rows = [{ predicted: 7, actual: 6, at: '2026-01-10T12:00:00.000Z' }];
  assert.equal(CALIBRATION_STORAGE_KEY, 'fuxi-yuxi:calibration');
  assert.deepEqual(
    saveCalibrationRows(storage, rows),
    rows,
  );
  assert.equal(storage.getItem(CALIBRATION_STORAGE_KEY), serializeCalibrationRows(rows));
  assert.deepEqual(loadCalibrationRows(storage), rows);

  const appended = appendCalibrationRow(rows, {
    predicted: 8,
    actual: 8,
    at: '2026-01-11T12:00:00.000Z',
  });
  assert.equal(appended.length, 2);
  assert.deepEqual(parseCalibrationRows('not json'), []);
  assert.deepEqual(
    parseCalibrationRows(
      JSON.stringify([
        { predicted: 11, actual: 2, at: 'bad' },
        { predicted: 5, actual: 4, at: '2026-01-10T12:00:00.000Z' },
      ]),
    ),
    [{ predicted: 5, actual: 4, at: '2026-01-10T12:00:00.000Z' }],
  );
});

test('tone parsing derives tone pairs from real vocab pinyin', () => {
  assert.deepEqual(tonePairFromPinyin('yīnyuè', '音乐'), { first: 1, second: 4 });
  assert.deepEqual(tonePairFromPinyin('chūlai', '出来'), { first: 1, second: 5 });
  assert.deepEqual(tonePairFromPinyin('huílai', '回来'), { first: 2, second: 5 });
  assert.deepEqual(tonePairFromPinyin('Hàn-Yīng', '汉英'), { first: 4, second: 1 });
  assert.deepEqual(tonePairFromPinyin('qūbiézhēn', '曲别针'), { first: 1, second: 2 });
  assert.deepEqual(tonePairFromPinyin('bāng máng', '帮忙'), { first: 1, second: 2 });
  assert.deepEqual(tonePairFromPinyin('lǚxíng', '旅行'), { first: 3, second: 2 });
  assert.equal(tonePairFromPinyin('shìr', '事儿'), null);
  assert.equal(tonePairFromPinyin('zài', '在'), null);
});

test('tone grid only attributes listening reviews with a two-syllable tone pair', () => {
  const cards: ProgressCardInfo[] = [
    {
      id: 'c:music:vocab-audio',
      lessonId: 'lesson',
      type: 'vocab-audio',
      front: 'listen',
      hint: '',
      pinyin: 'yīnyuè',
      hanzi: '音乐',
    },
    {
      id: 'c:out:vocab-audio',
      lessonId: 'lesson',
      type: 'vocab-audio',
      front: 'listen',
      hint: '',
      pinyin: 'chūlai',
      hanzi: '出来',
    },
    {
      id: 'c:read:vocab-recognition',
      lessonId: 'lesson',
      type: 'vocab-recognition',
      front: 'read',
      hint: '',
      pinyin: 'yīnyuè',
      hanzi: '音乐',
    },
  ];
  const reviews = [
    ...Array.from({ length: 10 }, (_, index) =>
      reviewLog(
        'c:music:vocab-audio',
        `2026-01-10T10:${String(index).padStart(2, '0')}:00.000Z`,
        index < 4 ? 'again' : 'good',
      ),
    ),
    reviewLog('c:out:vocab-audio', '2026-01-10T11:00:00.000Z', 'good'),
    reviewLog('c:out:vocab-audio', '2026-01-10T11:01:00.000Z', 'good'),
    reviewLog('c:read:vocab-recognition', '2026-01-10T11:02:00.000Z', 'again'),
  ];
  const grid = computeToneGrid(
    { version: 1, cards: {}, reviews },
    cards,
  );
  assert.equal(grid.dataAvailable, true);
  assert.equal(grid.totalAttempts, 12);
  assert.equal(grid.rows.length, 4);
  assert.equal(grid.rows[0]!.cells.length, 5);
  const weak = grid.rows[0]!.cells[3]!;
  assert.equal(weak.label, '1→4');
  assert.equal(weak.attempts, 10);
  assert.equal(weak.accuracy, 0.6);
  assert.equal(weak.weak, true);
  assert.ok(0.6 < TONE_WEAK_THRESHOLD);
  const neutral = grid.rows[0]!.cells[4]!;
  assert.equal(neutral.label, '1→轻');
  assert.equal(neutral.accuracy, 1);
  assert.equal(neutral.weak, false);

  const empty = computeToneGrid(
    { version: 1, cards: {}, reviews: [] },
    cards,
  );
  assert.equal(empty.dataAvailable, false);
  assert.equal(empty.totalAttempts, 0);
});

test('relative day labels use UTC day boundaries', () => {
  const now = '2026-01-10T12:00:00.000Z';
  assert.equal(formatRelativeDay('2026-01-10T01:00:00.000Z', now), '今天');
  assert.equal(formatRelativeDay('2026-01-09T23:00:00.000Z', now), '昨天');
  assert.equal(formatRelativeDay('2026-01-07T12:00:00.000Z', now), '3 天前');
  assert.equal(formatRelativeDay('2025-11-01T12:00:00.000Z', now), '2025-11-01');
  assert.equal(formatRelativeDay(null, now), '—');
});
