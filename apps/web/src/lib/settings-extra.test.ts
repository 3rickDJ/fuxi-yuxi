import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_MIRROR_FILES,
  TOUCH_LONG_PRESS_MS,
  DEFAULT_GRADING_MODE,
  DEFAULT_PINYIN_MODE,
  DEFAULT_VOICE_WORDMATCH,
  GRADING_MODE_KEY,
  PINYIN_MODE_KEY,
  VOICE_WORDMATCH_KEY,
  formatAudioMirrorNote,
  loadGradingMode,
  loadPinyinMode,
  loadVoiceWordmatch,
  offlineStatusLabel,
  parseGradingMode,
  parsePinyinMode,
  parseVoiceWordmatch,
  saveGradingMode,
  savePinyinMode,
  saveVoiceWordmatch,
} from './settings-extra.ts';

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

test('extra setting keys and defaults match the shared contract', () => {
  assert.equal(PINYIN_MODE_KEY, 'fuxi-yuxi:pinyin-mode');
  assert.equal(GRADING_MODE_KEY, 'fuxi-yuxi:grading-mode');
  assert.equal(VOICE_WORDMATCH_KEY, 'fuxi-yuxi:voice-wordmatch');
  assert.equal(DEFAULT_PINYIN_MODE, 'tones');
  assert.equal(DEFAULT_GRADING_MODE, '2');
  assert.equal(DEFAULT_VOICE_WORDMATCH, 'off');
  assert.equal(TOUCH_LONG_PRESS_MS, 600);
});

test('pinyin mode parses valid values, falls back to tones and persists raw values', () => {
  assert.equal(parsePinyinMode('all'), 'all');
  assert.equal(parsePinyinMode('difficult'), 'difficult');
  assert.equal(parsePinyinMode('tones'), 'tones');
  assert.equal(parsePinyinMode('hard'), 'tones');
  assert.equal(parsePinyinMode(null), 'tones');
  assert.equal(parsePinyinMode(''), 'tones');

  const storage = memoryStorage({ [PINYIN_MODE_KEY]: 'all' });
  assert.equal(loadPinyinMode(storage), 'all');
  assert.equal(savePinyinMode(storage, 'difficult'), 'difficult');
  assert.equal(storage.map.get(PINYIN_MODE_KEY), 'difficult');
  assert.equal(loadPinyinMode(storage), 'difficult');

  const invalidStorage = memoryStorage({ [PINYIN_MODE_KEY]: 'weird' });
  assert.equal(loadPinyinMode(invalidStorage), 'tones');
  assert.equal(
    savePinyinMode(invalidStorage, 'weird' as unknown as 'all'),
    'tones',
  );
  assert.equal(invalidStorage.map.get(PINYIN_MODE_KEY), 'tones');
});

test('grading mode parses 2/4, defaults to 2 and persists raw values', () => {
  assert.equal(parseGradingMode('2'), '2');
  assert.equal(parseGradingMode('4'), '4');
  assert.equal(parseGradingMode('four'), '2');
  assert.equal(parseGradingMode(null), '2');

  const storage = memoryStorage();
  assert.equal(loadGradingMode(storage), '2');
  assert.equal(saveGradingMode(storage, '4'), '4');
  assert.equal(storage.map.get(GRADING_MODE_KEY), '4');
  assert.equal(loadGradingMode(storage), '4');
  assert.equal(loadGradingMode(memoryStorage({ [GRADING_MODE_KEY]: 'bad' })), '2');
});

test('voice word-match toggle defaults off and persists on/off raw values', () => {
  assert.equal(parseVoiceWordmatch('on'), 'on');
  assert.equal(parseVoiceWordmatch('off'), 'off');
  assert.equal(parseVoiceWordmatch('true'), 'off');
  assert.equal(parseVoiceWordmatch(null), 'off');

  const storage = memoryStorage();
  assert.equal(loadVoiceWordmatch(storage), 'off');
  assert.equal(saveVoiceWordmatch(storage, 'on'), 'on');
  assert.equal(storage.map.get(VOICE_WORDMATCH_KEY), 'on');
  assert.equal(loadVoiceWordmatch(storage), 'on');
  assert.equal(saveVoiceWordmatch(storage, 'off'), 'off');
  assert.equal(storage.map.get(VOICE_WORDMATCH_KEY), 'off');
});

test('loads recover from storage read errors with the documented defaults', () => {
  const broken = {
    getItem(): string | null {
      throw new Error('storage unavailable');
    },
    setItem(): void {},
  };
  assert.equal(loadPinyinMode(broken), 'tones');
  assert.equal(loadGradingMode(broken), '2');
  assert.equal(loadVoiceWordmatch(broken), 'off');
});

test('offline status depends on the service worker controller', () => {
  assert.equal(offlineStatusLabel(true), '离线就绪');
  assert.equal(offlineStatusLabel(false), '在线');
});

test('audio mirror note derives the static size from the bundled audio files', () => {
  assert.equal(AUDIO_MIRROR_FILES, 8);
  assert.equal(formatAudioMirrorNote(), '音频镜像：8 个文件 · 约 9.4 MB');
  assert.equal(formatAudioMirrorNote(1_000_000, 2), '音频镜像：2 个文件 · 约 1.0 MB');
});
