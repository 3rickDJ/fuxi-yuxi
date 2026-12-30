import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PINYIN_MODE,
  PINYIN_MODE_STORAGE_KEY,
  buildPassageHelp,
  buildRubyUnits,
  canPeekDictation,
  checklistItemIds,
  diffSentenceSelection,
  expectedSentenceTokenOrder,
  findDictationItem,
  loadPinyinMode,
  parsePinyinMode,
  pinyinModeHint,
  pinyinModeLabel,
  pinyinRtText,
  savePinyinMode,
  segmentPinyin,
  shouldShowOfflineBadge,
  summarizeLessonChecklist,
  toneSymbolForSyllable,
  toneSymbols,
  type KeyValueStorage,
} from './lesson-view.ts';

interface MemoryStorage extends KeyValueStorage {
  map: Map<string, string>;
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

test('pinyin mode defaults to tones and persists under the documented key', () => {
  assert.equal(PINYIN_MODE_STORAGE_KEY, 'fuxi-yuxi:pinyin-mode');
  assert.equal(DEFAULT_PINYIN_MODE, 'tones');
  assert.equal(parsePinyinMode(null), 'tones');
  assert.equal(parsePinyinMode('invalid'), 'tones');
  assert.equal(parsePinyinMode('all'), 'all');
  assert.equal(parsePinyinMode('difficult'), 'difficult');

  const storage = memoryStorage();
  assert.equal(loadPinyinMode(storage), 'tones');
  savePinyinMode(storage, 'difficult');
  assert.equal(storage.map.get('fuxi-yuxi:pinyin-mode'), 'difficult');
  assert.equal(loadPinyinMode(storage), 'difficult');
});

test('pinyin mode labels, hints and rt text follow the selected mode', () => {
  assert.equal(pinyinModeLabel('all'), '全部');
  assert.equal(pinyinModeLabel('difficult'), '难词');
  assert.equal(pinyinModeLabel('tones'), '只标声调');
  assert.match(pinyinModeHint('tones'), /只标声调/);
  assert.match(pinyinModeHint('difficult'), /难词/);
  assert.equal(pinyinRtText('all', 'yīnyuè', 'ˉˋ'), 'yīnyuè');
  assert.equal(pinyinRtText('difficult', 'yīnyuè', 'ˉˋ'), 'yīnyuè');
  assert.equal(pinyinRtText('tones', 'yīnyuè', 'ˉˋ'), 'ˉˋ');
});

test('pinyin segmentation handles multi-syllable words, erhua and capitals', () => {
  assert.deepEqual(segmentPinyin('yīnyuè'), ['yīn', 'yuè']);
  assert.deepEqual(segmentPinyin('shìr'), ['shìr']);
  assert.deepEqual(segmentPinyin('yíxiàr'), ['yí', 'xiàr']);
  assert.deepEqual(segmentPinyin('cānguān'), ['cān', 'guān']);
  assert.deepEqual(segmentPinyin('Hàn-Yīng'), ['Hàn', 'Yīng']);
  assert.equal(toneSymbolForSyllable('yīn'), 'ˉ');
  assert.equal(toneSymbolForSyllable('yuè'), 'ˋ');
  assert.equal(toneSymbolForSyllable('ne'), '˙');
  assert.equal(toneSymbols('yīnyuè'), 'ˉˋ');
});

test('ruby units align hanzi, erhua and punctuation with pinyin and vocab flags', () => {
  const vocab = [
    { id: 'v-yinyue', hanzi: '音乐', pinyin: 'yīnyuè', english: '/music/', spanish: 'música' },
    { id: 'v-shi', hanzi: '事儿', pinyin: 'shìr', english: '/matter/', spanish: 'asunto' },
  ];
  const units = buildRubyUnits('他正在听音乐呢。', 'Tā zhèngzài tīng yīnyuè ne.', vocab);
  const chars = units.filter((unit) => unit.type === 'char');
  assert.deepEqual(
    chars.map((unit) => (unit.type === 'char' ? unit.hanzi : '')),
    ['他', '正', '在', '听', '音', '乐', '呢'],
  );
  const musicChars = chars.filter(
    (unit) => unit.type === 'char' && unit.vocabId === 'v-yinyue',
  );
  assert.deepEqual(
    musicChars.map((unit) => (unit.type === 'char' ? unit.hanzi : '')),
    ['音', '乐'],
  );
  assert.equal(chars[0]?.type === 'char' ? chars[0].difficult : true, false);
  const punct = units.filter((unit) => unit.type === 'punct');
  assert.deepEqual(punct, [{ type: 'punct', text: '。' }]);

  const erhua = buildRubyUnits('下午你有事儿吗？', 'Xiàwǔ nǐ yǒu shìr ma?', vocab);
  const shir = erhua.find(
    (unit) => unit.type === 'char' && unit.hanzi === '事儿',
  );
  assert.ok(shir && shir.type === 'char');
  assert.equal(shir.pinyin, 'shìr');
  assert.equal(shir.tone, 'ˋ');
  assert.equal(shir.difficult, true);
});

test('passage help honours Spanish default, English option and text fallback', () => {
  const vocab = {
    id: 'v-yinyue',
    hanzi: '音乐',
    pinyin: 'yīnyuè',
    pos: '名 n.',
    english: '/music/',
    spanish: 'música',
  };
  const item = {
    id: 't1',
    hanzi: '他在听音乐呢。',
    pinyin: 'Tā zài tīng yīnyuè ne.',
    spanish: 'Él está escuchando música.',
  };

  const spanish = buildPassageHelp({
    tokenHanzi: '音乐',
    tokenPinyin: 'yīnyuè',
    vocab,
    item,
    language: 'es',
  });
  assert.equal(spanish.hanzi, '音乐');
  assert.equal(spanish.pinyin, 'yīnyuè');
  assert.deepEqual(spanish.lines, [
    { label: '词性', value: '名 n.' },
    { label: '西语', value: 'música' },
  ]);

  const english = buildPassageHelp({
    tokenHanzi: '音乐',
    tokenPinyin: 'yīnyuè',
    vocab,
    item,
    language: 'en',
  });
  assert.deepEqual(english.lines, [
    { label: '词性', value: '名 n.' },
    { label: '英语', value: '/music/' },
  ]);

  const fallback = buildPassageHelp({
    tokenHanzi: '听',
    tokenPinyin: 'tīng',
    item,
    language: 'es',
  });
  assert.equal(fallback.hanzi, '他在听音乐呢。');
  assert.equal(fallback.pinyin, 'Tā zài tīng yīnyuè ne.');
  assert.deepEqual(fallback.lines, [
    { label: '西语', value: 'Él está escuchando música.' },
  ]);
});

test('checklist summary counts real checklist items and detects completion', () => {
  const lesson = {
    exercises: [
      { type: 'checklist', items: [{ id: 'a' }, { id: 'b' }] },
      { type: 'sentence-build', items: [{ id: 'build-1' }] },
      { type: 'typed-fill', items: [{ id: 'fill-1' }] },
      { type: 'checklist', items: [{ id: 'c' }] },
    ],
  };
  assert.deepEqual(checklistItemIds(lesson), ['a', 'b', 'c']);

  const partial = summarizeLessonChecklist(lesson, {
    version: 1,
    done: ['b'],
  });
  assert.deepEqual(partial, { done: 1, total: 3, complete: false });

  const complete = summarizeLessonChecklist(lesson, {
    version: 1,
    done: ['a', 'b', 'c', 'unrelated'],
  });
  assert.deepEqual(complete, { done: 3, total: 3, complete: true });
});

test('sentence token diff reflects expected order and marks misplaced tiles', () => {
  const tokens = ['教', '阅读', '林老师', '和', '我们', '听力'];
  const order = expectedSentenceTokenOrder(tokens, '林老师教我们阅读和听力。');
  assert.deepEqual(order, ['林老师', '教', '我们', '阅读', '和', '听力']);

  assert.deepEqual(
    diffSentenceSelection(['林老师', '教', '我们', '阅读', '和', '听力'], order),
    [
      { token: '林老师', ok: true },
      { token: '教', ok: true },
      { token: '我们', ok: true },
      { token: '阅读', ok: true },
      { token: '和', ok: true },
      { token: '听力', ok: true },
    ],
  );
  assert.deepEqual(diffSentenceSelection(['教', '林老师'], order), [
    { token: '教', ok: false },
    { token: '林老师', ok: false },
  ]);
});

test('dictation item uses real audio-backed text and peek opens only after attempt or skip', () => {
  const lesson = {
    audio: [{ file: '17-1.mp3', sections: ['text-1'] }],
    text: [
      { id: 'n', hanzi: '（旁白）', pinyin: 'Pángbái', audioRef: '17-1.mp3' },
      { id: 'd', hanzi: '麦克在宿舍吗？', pinyin: 'Màikè zài sùshè ma?', speaker: '玛丽', audioRef: '17-1.mp3' },
      { id: 'missing', hanzi: '没有音频', pinyin: 'Méiyǒu yīnpín', audioRef: 'missing.mp3' },
    ],
  };
  const item = findDictationItem(lesson);
  assert.equal(item?.id, 'd');
  assert.equal(findDictationItem({ text: [] }), null);
  assert.equal(findDictationItem({ audio: [{ file: 'x.mp3' }], text: [{ id: 'x', hanzi: '甲', pinyin: 'jiǎ' }] }), null);

  assert.equal(canPeekDictation({ attempted: false, skipped: false }), false);
  assert.equal(canPeekDictation({ attempted: true, skipped: false }), true);
  assert.equal(canPeekDictation({ attempted: false, skipped: true }), true);
});

test('offline badge shows when a service worker controls the page or the browser is offline', () => {
  assert.equal(shouldShowOfflineBadge({ serviceWorkerController: null, online: true }), false);
  assert.equal(shouldShowOfflineBadge({ serviceWorkerController: {}, online: true }), true);
  assert.equal(shouldShowOfflineBadge({ serviceWorkerController: null, online: false }), true);
});
