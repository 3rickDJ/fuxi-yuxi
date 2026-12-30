import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TONE_DRILLS_KEY,
  applyToneMark,
  buildShadowItems,
  buildToneDrillItems,
  canRecordAudio,
  emptyToneDrillStats,
  formatDuration,
  loadToneDrillStats,
  parseToneDrillStats,
  parseToneFromPinyin,
  recordToneDrillResult,
  saveToneDrillStats,
  selectRecorderMime,
  serializeToneDrillStats,
  stripToneMarks,
  toneInfo,
  type ToneDrillStats,
  type VoiceLessonSource,
} from './voice-recorder.ts';

interface MemoryStorage {
  map: Map<string, string>;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function memoryStorage(initial: Record<string, string> = {}): MemoryStorage {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(key) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

test('recorder mime selection prefers opus webm and falls back cleanly', () => {
  assert.equal(
    selectRecorderMime(() => true),
    'audio/webm;codecs=opus',
  );
  assert.equal(
    selectRecorderMime((mime) => mime === 'audio/mp4'),
    'audio/mp4',
  );
  assert.equal(
    selectRecorderMime((mime) => mime === 'audio/webm'),
    'audio/webm',
  );
  assert.equal(
    selectRecorderMime(() => false),
    null,
  );
  assert.equal(
    selectRecorderMime(() => {
      throw new TypeError('unsupported');
    }),
    null,
  );
});

test('recording requires both MediaRecorder and getUserMedia', () => {
  assert.equal(canRecordAudio(true, true), true);
  assert.equal(canRecordAudio(true, false), false);
  assert.equal(canRecordAudio(false, true), false);
  assert.equal(canRecordAudio(false, false), false);
});

test('formatDuration renders midnight-free m:ss and clamps bad input', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(999), '0:00');
  assert.equal(formatDuration(3000), '0:03');
  assert.equal(formatDuration(65000), '1:05');
  assert.equal(formatDuration(-5), '0:00');
  assert.equal(formatDuration(Number.NaN), '0:00');
  assert.equal(formatDuration(Number.POSITIVE_INFINITY), '0:00');
});

test('parseToneFromPinyin reads one tone mark and rejects neutral or multiple syllables', () => {
  assert.equal(parseToneFromPinyin('mā'), 1);
  assert.equal(parseToneFromPinyin('má'), 2);
  assert.equal(parseToneFromPinyin('mǎ'), 3);
  assert.equal(parseToneFromPinyin('mà'), 4);
  assert.equal(parseToneFromPinyin('lǜ'), 4);
  assert.equal(parseToneFromPinyin('Xué'), 2);
  assert.equal(parseToneFromPinyin('ma'), null);
  assert.equal(parseToneFromPinyin('yīnyuè'), null);
  assert.equal(parseToneFromPinyin(''), null);
});

test('stripToneMarks and applyToneMark follow standard pinyin placement', () => {
  assert.equal(stripToneMarks('yīnyuè'), 'yinyue');
  assert.equal(stripToneMarks('lǜ'), 'lü');
  assert.equal(stripToneMarks('Nǚ'), 'Nü');

  assert.equal(applyToneMark('zai', 1), 'zāi');
  assert.equal(applyToneMark('zai', 4), 'zài');
  assert.equal(applyToneMark('ma', 2), 'má');
  assert.equal(applyToneMark('shi', 3), 'shǐ');
  assert.equal(applyToneMark('lü', 3), 'lǚ');
  assert.equal(applyToneMark('liu', 2), 'liú');
  assert.equal(applyToneMark('hui', 4), 'huì');
  assert.equal(applyToneMark('jiao', 1), 'jiāo');
  assert.equal(applyToneMark('xing', 2), 'xíng');
  assert.equal(applyToneMark('yue', 4), 'yuè');
  assert.equal(applyToneMark('', 1), '');
});

test('toneInfo provides tone names, contours and rules for all four tones', () => {
  assert.deepEqual(
    [1, 2, 3, 4].map((tone) => toneInfo(tone as 1 | 2 | 3 | 4).name),
    ['一声', '二声', '三声', '四声'],
  );
  assert.deepEqual(
    [1, 2, 3, 4].map((tone) => toneInfo(tone as 1 | 2 | 3 | 4).contourName),
    ['高平', '升调', '降升', '高降'],
  );
  assert.equal(toneInfo(1).contourPath, 'M4 3 H36');
  assert.equal(toneInfo(4).contourPath, 'M4 3 C14 5 24 10 36 12');
  assert.match(toneInfo(2).rule, /升调/);
  assert.match(toneInfo(4).rule, /降调/);
});

test('buildShadowItems keeps real vocab with audioRef and derives three concrete checks', () => {
  const lessons: VoiceLessonSource[] = [
    {
      id: 'lesson-18',
      number: 18,
      vocab: [
        {
          id: 'v18-1',
          hanzi: '修',
          pinyin: 'xiū',
          spanish: 'reparar',
          english: 'to repair',
          audioRef: '18-3.mp3',
        },
      ],
    },
    {
      id: 'lesson-17',
      number: 17,
      vocab: [
        {
          id: 'v17-1',
          hanzi: '音乐',
          pinyin: 'yīnyuè',
          spanish: 'música',
          english: 'music',
          audioRef: '17-3.mp3',
        },
        {
          id: 'v17-2',
          hanzi: '没有音频',
          pinyin: 'méiyǒu yīnpín',
          spanish: 'sin audio',
          english: 'no audio',
          audioRef: null,
        },
      ],
    },
  ];

  const items = buildShadowItems(lessons);
  assert.equal(items.length, 2);
  assert.deepEqual(
    items.map((item) => item.id),
    ['shadow:lesson-17:v17-1', 'shadow:lesson-18:v18-1'],
  );

  const first = items[0];
  assert.equal(first.lessonId, 'lesson-17');
  assert.equal(first.hanzi, '音乐');
  assert.equal(first.pinyin, 'yīnyuè');
  assert.equal(first.glossEs, 'música');
  assert.equal(first.glossEn, 'music');
  assert.equal(first.audioRef, '17-3.mp3');
  assert.equal(first.checks.length, 3);
  assert.match(first.checks[0], /声调/);
  assert.match(first.checks[0], /yīnyuè/);
  assert.match(first.checks[1], /节奏/);
  assert.match(first.checks[2], /音节/);
});

test('buildToneDrillItems uses real single-syllable vocab with audioRef and skips the rest', () => {
  const lessons: VoiceLessonSource[] = [
    {
      id: 'lesson-17',
      number: 17,
      vocab: [
        {
          id: 'v1',
          hanzi: '在',
          pinyin: 'zài',
          spanish: 'estar',
          english: 'at',
          audioRef: '17-3.mp3',
        },
        {
          id: 'v2',
          hanzi: '音乐',
          pinyin: 'yīnyuè',
          spanish: 'música',
          english: 'music',
          audioRef: '17-3.mp3',
        },
        {
          id: 'v3',
          hanzi: '的',
          pinyin: 'de',
          spanish: 'de',
          english: 'of',
          audioRef: '17-3.mp3',
        },
        {
          id: 'v4',
          hanzi: '吗',
          pinyin: 'ma',
          spanish: 'partícula',
          english: 'question particle',
          audioRef: '17-3.mp3',
        },
        {
          id: 'v5',
          hanzi: '无',
          pinyin: 'wú',
          spanish: 'sin',
          english: 'without',
          audioRef: null,
        },
        {
          id: 'v6',
          hanzi: '出来',
          pinyin: 'chūlai',
          spanish: 'salir',
          english: 'come out',
          audioRef: '17-3.mp3',
        },
      ],
    },
  ];

  const items = buildToneDrillItems(lessons);
  assert.equal(items.length, 1);
  assert.deepEqual(items[0], {
    id: 'tone:lesson-17:v1',
    lessonId: 'lesson-17',
    hanzi: '在',
    pinyin: 'zài',
    basePinyin: 'zai',
    tone: 4,
    audioRef: '17-3.mp3',
    glossEs: 'estar',
    glossEn: 'at',
  });
});

test('buildToneDrillItems deduplicates repeated hanzi+pinyin across lessons', () => {
  const lessons: VoiceLessonSource[] = [
    {
      id: 'lesson-17',
      number: 17,
      vocab: [{ id: 'a', hanzi: '在', pinyin: 'zài', audioRef: '17-3.mp3' }],
    },
    {
      id: 'lesson-18',
      number: 18,
      vocab: [{ id: 'b', hanzi: '在', pinyin: 'zài', audioRef: '18-3.mp3' }],
    },
  ];
  const items = buildToneDrillItems(lessons);
  assert.equal(items.length, 1);
  assert.equal(items[0].lessonId, 'lesson-17');
});

test('tone drill stats track per-tone and per-pair attempts and misses immutably', () => {
  const initial = emptyToneDrillStats();
  assert.equal(initial.version, 1);
  assert.deepEqual(initial.attemptsByTone, { '1': 0, '2': 0, '3': 0, '4': 0 });
  assert.deepEqual(initial.missesByTone, { '1': 0, '2': 0, '3': 0, '4': 0 });
  assert.deepEqual(initial.attemptsByPair, {});
  assert.deepEqual(initial.missesByPair, {});

  const one = recordToneDrillResult(initial, 4, 2);
  assert.deepEqual(initial, emptyToneDrillStats());
  assert.equal(one.attemptsByTone['4'], 1);
  assert.equal(one.missesByTone['4'], 1);
  assert.equal(one.attemptsByPair['4-2'], 1);
  assert.equal(one.missesByPair['4-2'], 1);

  const two = recordToneDrillResult(one, 3, 3);
  assert.equal(two.attemptsByTone['3'], 1);
  assert.equal(two.missesByTone['3'], 0);
  assert.equal(two.attemptsByPair['3-3'], 1);
  assert.equal(two.missesByPair['3-3'], undefined);
  assert.equal(one.attemptsByTone['3'], 0);
});

test('tone drill stats parse corrupted data safely and round-trip through localStorage', () => {
  const stats: ToneDrillStats = recordToneDrillResult(
    recordToneDrillResult(emptyToneDrillStats(), 2, 3),
    2,
    2,
  );
  const serialized = serializeToneDrillStats(stats);
  assert.deepEqual(parseToneDrillStats(serialized), stats);
  assert.deepEqual(parseToneDrillStats(null), emptyToneDrillStats());
  assert.deepEqual(parseToneDrillStats('not json'), emptyToneDrillStats());
  assert.deepEqual(parseToneDrillStats('{"version":2}'), emptyToneDrillStats());

  const sanitized = parseToneDrillStats(
    JSON.stringify({
      version: 1,
      attemptsByTone: { '1': 2, '5': 9, '2': -1 },
      missesByTone: { '1': 'x' },
      attemptsByPair: { '1-2': 3, '9-2': 4, 'nope': 1 },
      missesByPair: { '1-2': 1, '1-9': 2 },
    }),
  );
  assert.equal(sanitized.attemptsByTone['1'], 2);
  assert.equal(sanitized.attemptsByTone['2'], 0);
  assert.equal((sanitized.attemptsByTone as Record<string, number>)['5'], undefined);
  assert.equal(sanitized.missesByTone['1'], 0);
  assert.equal(sanitized.attemptsByPair['1-2'], 3);
  assert.equal(sanitized.attemptsByPair['9-2'], undefined);
  assert.equal(sanitized.attemptsByPair['nope'], undefined);
  assert.equal(sanitized.missesByPair['1-2'], 1);
  assert.equal(sanitized.missesByPair['1-9'], undefined);

  const storage = memoryStorage();
  assert.deepEqual(loadToneDrillStats(storage), emptyToneDrillStats());
  const saved = saveToneDrillStats(storage, stats);
  assert.deepEqual(saved, stats);
  assert.deepEqual(loadToneDrillStats(storage), stats);
  assert.equal(TONE_DRILLS_KEY, 'fuxi-yuxi:tone-drills');
  assert.equal(storage.map.get(TONE_DRILLS_KEY), serialized);
});
