export type ToneNumber = 1 | 2 | 3 | 4;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const RECORDER_MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
] as const;

export function selectRecorderMime(
  isSupported: (mime: string) => boolean,
): string | null {
  for (const mime of RECORDER_MIME_CANDIDATES) {
    try {
      if (isSupported(mime)) return mime;
    } catch {
      // A feature-detection probe that throws counts as unsupported.
    }
  }
  return null;
}

export function canRecordAudio(
  hasMediaRecorder: boolean,
  hasGetUserMedia: boolean,
): boolean {
  return hasMediaRecorder && hasGetUserMedia;
}

export function formatDuration(ms: number): string {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0;
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const BASE_VOWELS = ['a', 'e', 'i', 'o', 'u', 'ü'] as const;
type BaseVowel = (typeof BASE_VOWELS)[number];

const MARKED_VOWELS: Record<string, readonly [string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
  A: ['Ā', 'Á', 'Ǎ', 'À'],
  E: ['Ē', 'É', 'Ě', 'È'],
  I: ['Ī', 'Í', 'Ǐ', 'Ì'],
  O: ['Ō', 'Ó', 'Ǒ', 'Ò'],
  U: ['Ū', 'Ú', 'Ǔ', 'Ù'],
  Ü: ['Ǖ', 'Ǘ', 'Ǚ', 'Ǜ'],
};

const TONE_BY_CHAR = new Map<string, ToneNumber>();
const BASE_BY_CHAR = new Map<string, string>();

for (const base of BASE_VOWELS) {
  const lower = base;
  const upper = base.toUpperCase();
  BASE_BY_CHAR.set(lower, lower);
  BASE_BY_CHAR.set(upper, upper);
  const lowerMarks = MARKED_VOWELS[lower];
  const upperMarks = MARKED_VOWELS[upper];
  if (lowerMarks && upperMarks) {
    for (let i = 0; i < 4; i += 1) {
      const tone = (i + 1) as ToneNumber;
      TONE_BY_CHAR.set(lowerMarks[i], tone);
      TONE_BY_CHAR.set(upperMarks[i], tone);
      BASE_BY_CHAR.set(lowerMarks[i], lower);
      BASE_BY_CHAR.set(upperMarks[i], upper);
    }
  }
}

export function stripToneMarks(pinyin: string): string {
  let result = '';
  for (const char of Array.from(pinyin)) {
    result += BASE_BY_CHAR.get(char) ?? char;
  }
  return result;
}

export function parseToneFromPinyin(pinyin: string): ToneNumber | null {
  let found: ToneNumber | null = null;
  for (const char of Array.from(pinyin)) {
    const tone = TONE_BY_CHAR.get(char);
    if (tone === undefined) continue;
    if (found !== null) return null;
    found = tone;
  }
  return found;
}

export function applyToneMark(base: string, tone: ToneNumber): string {
  const plain = stripToneMarks(base);
  const chars = Array.from(plain);
  if (chars.length === 0) return plain;

  const lower = chars.map((char) => char.toLowerCase());
  let index = lower.indexOf('a');
  if (index < 0) index = lower.indexOf('o');
  if (index < 0) index = lower.indexOf('e');

  if (index < 0) {
    for (let i = 0; i < lower.length - 1; i += 1) {
      if (lower[i] === 'i' && lower[i + 1] === 'u') {
        index = i + 1;
        break;
      }
      if (lower[i] === 'u' && lower[i + 1] === 'i') {
        index = i + 1;
        break;
      }
    }
  }

  if (index < 0) {
    for (let i = lower.length - 1; i >= 0; i -= 1) {
      if (BASE_VOWELS.includes(lower[i] as BaseVowel)) {
        index = i;
        break;
      }
    }
  }

  if (index < 0) return plain;
  const char = chars[index];
  const lowerChar = char.toLowerCase();
  const marks = MARKED_VOWELS[lowerChar];
  if (!marks) return plain;
  const marked = marks[tone - 1];
  chars[index] = char === char.toUpperCase() ? marked.toUpperCase() : marked;
  return chars.join('');
}

export interface ToneInfo {
  tone: ToneNumber;
  name: string;
  contourName: string;
  contourPath: string;
  rule: string;
}

export const TONE_INFO: Readonly<Record<ToneNumber, ToneInfo>> = {
  1: {
    tone: 1,
    name: '一声',
    contourName: '高平',
    contourPath: 'M4 3 H36',
    rule: '一声是高平调：保持高平，不升不降（mā）。',
  },
  2: {
    tone: 2,
    name: '二声',
    contourName: '升调',
    contourPath: 'M4 11 C14 10 24 5 36 3',
    rule: '二声是升调：从中升到高（má）。',
  },
  3: {
    tone: 3,
    name: '三声',
    contourName: '降升',
    contourPath: 'M4 4 C10 11 16 11 22 6 C28 2 32 2 36 3',
    rule: '三声是降升调：先降到低再升上去（mǎ）。',
  },
  4: {
    tone: 4,
    name: '四声',
    contourName: '高降',
    contourPath: 'M4 3 C14 5 24 10 36 12',
    rule: '四声是降调：从高降到低（mà）。',
  },
};

export function toneInfo(tone: ToneNumber): ToneInfo {
  return TONE_INFO[tone];
}

export interface VoiceVocabSource {
  id?: string;
  hanzi: string;
  pinyin?: string;
  spanish?: string;
  english?: string;
  audioRef?: string | null;
}

export interface VoiceLessonSource {
  id: string;
  number?: number;
  vocab: readonly VoiceVocabSource[];
}

export interface ShadowItem {
  id: string;
  lessonId: string;
  hanzi: string;
  pinyin: string;
  glossEs: string;
  glossEn: string;
  audioRef: string;
  checks: [string, string, string];
}

export interface ToneDrillItem {
  id: string;
  lessonId: string;
  hanzi: string;
  pinyin: string;
  basePinyin: string;
  tone: ToneNumber;
  audioRef: string;
  glossEs?: string;
  glossEn?: string;
}

function sortedLessons(
  lessons: readonly VoiceLessonSource[],
): VoiceLessonSource[] {
  return [...lessons].sort(
    (a, b) =>
      (a.number ?? 0) - (b.number ?? 0) || a.id.localeCompare(b.id),
  );
}

function cleanAudioRef(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function buildShadowItems(
  lessons: readonly VoiceLessonSource[],
): ShadowItem[] {
  const items: ShadowItem[] = [];
  for (const lesson of sortedLessons(lessons)) {
    for (const [index, vocab] of lesson.vocab.entries()) {
      const hanzi = vocab.hanzi?.trim() ?? '';
      const pinyin = vocab.pinyin?.trim() ?? '';
      const audioRef = cleanAudioRef(vocab.audioRef);
      if (hanzi.length === 0 || pinyin.length === 0 || audioRef === null) {
        continue;
      }
      const glossEs = (vocab.spanish ?? vocab.english ?? '').trim();
      const glossEn = (vocab.english ?? vocab.spanish ?? '').trim();
      items.push({
        id: `shadow:${lesson.id}:${vocab.id ?? index}`,
        lessonId: lesson.id,
        hanzi,
        pinyin,
        glossEs,
        glossEn,
        audioRef,
        checks: [
          `声调：对照拼音 ${pinyin}，每个音节的声调读对了吗？`,
          '节奏：词块之间停顿自然、不拖长吗？',
          '音节：每个音节都清楚、没有被吞掉吗？',
        ],
      });
    }
  }
  return items;
}

export function buildToneDrillItems(
  lessons: readonly VoiceLessonSource[],
): ToneDrillItem[] {
  const items: ToneDrillItem[] = [];
  const seen = new Set<string>();
  for (const lesson of sortedLessons(lessons)) {
    for (const [index, vocab] of lesson.vocab.entries()) {
      const audioRef = cleanAudioRef(vocab.audioRef);
      const hanzi = vocab.hanzi?.trim() ?? '';
      const pinyin = vocab.pinyin?.trim() ?? '';
      if (audioRef === null || pinyin.length === 0) continue;
      if (/[\s\-'’,]/.test(pinyin)) continue;

      const cjk = hanzi.match(/[\u3400-\u9fff]/g);
      if (!cjk || cjk.length !== 1 || hanzi !== cjk[0]) continue;

      const tone = parseToneFromPinyin(pinyin);
      if (tone === null) continue;
      const basePinyin = stripToneMarks(pinyin).toLowerCase();
      if (basePinyin.length === 0) continue;

      const dedupeKey = `${hanzi}\u0000${pinyin}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const item: ToneDrillItem = {
        id: `tone:${lesson.id}:${vocab.id ?? index}`,
        lessonId: lesson.id,
        hanzi,
        pinyin,
        basePinyin,
        tone,
        audioRef,
      };
      const glossEs = vocab.spanish?.trim();
      const glossEn = vocab.english?.trim();
      if (glossEs) item.glossEs = glossEs;
      if (glossEn) item.glossEn = glossEn;
      items.push(item);
    }
  }
  return items;
}

export const TONE_DRILLS_KEY = 'fuxi-yuxi:tone-drills';
export const TONE_DRILLS_VERSION = 1;

export type ToneStatsKey = '1' | '2' | '3' | '4';

export interface ToneDrillStats {
  version: number;
  attemptsByTone: Record<ToneStatsKey, number>;
  missesByTone: Record<ToneStatsKey, number>;
  attemptsByPair: Record<string, number>;
  missesByPair: Record<string, number>;
}

const TONE_STATS_KEYS: readonly ToneStatsKey[] = ['1', '2', '3', '4'];
const PAIR_KEY_PATTERN = /^[1-4]-[1-4]$/;

export function emptyToneDrillStats(): ToneDrillStats {
  return {
    version: TONE_DRILLS_VERSION,
    attemptsByTone: { '1': 0, '2': 0, '3': 0, '4': 0 },
    missesByTone: { '1': 0, '2': 0, '3': 0, '4': 0 },
    attemptsByPair: {},
    missesByPair: {},
  };
}

function isToneNumber(value: number): value is ToneNumber {
  return value === 1 || value === 2 || value === 3 || value === 4;
}

export function recordToneDrillResult(
  stats: ToneDrillStats,
  targetTone: ToneNumber,
  selectedTone: ToneNumber,
): ToneDrillStats {
  const next: ToneDrillStats = {
    version: TONE_DRILLS_VERSION,
    attemptsByTone: { ...stats.attemptsByTone },
    missesByTone: { ...stats.missesByTone },
    attemptsByPair: { ...stats.attemptsByPair },
    missesByPair: { ...stats.missesByPair },
  };
  if (!isToneNumber(targetTone) || !isToneNumber(selectedTone)) return next;

  const toneKey = String(targetTone) as ToneStatsKey;
  next.attemptsByTone[toneKey] = (next.attemptsByTone[toneKey] ?? 0) + 1;

  const pairKey = `${targetTone}-${selectedTone}`;
  next.attemptsByPair[pairKey] = (next.attemptsByPair[pairKey] ?? 0) + 1;

  if (targetTone !== selectedTone) {
    next.missesByTone[toneKey] = (next.missesByTone[toneKey] ?? 0) + 1;
    next.missesByPair[pairKey] = (next.missesByPair[pairKey] ?? 0) + 1;
  }
  return next;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readCount(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : 0;
}

function readCountMap(value: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  if (!isPlainObject(value)) return result;
  for (const [key, raw] of Object.entries(value)) {
    if (!PAIR_KEY_PATTERN.test(key)) continue;
    const count = readCount(raw);
    if (count > 0) result[key] = count;
  }
  return result;
}

function normalizeToneDrillStats(raw: unknown): ToneDrillStats {
  if (!isPlainObject(raw) || raw.version !== TONE_DRILLS_VERSION) {
    return emptyToneDrillStats();
  }
  const attemptsRaw = isPlainObject(raw.attemptsByTone)
    ? raw.attemptsByTone
    : {};
  const missesRaw = isPlainObject(raw.missesByTone) ? raw.missesByTone : {};
  const stats = emptyToneDrillStats();
  for (const key of TONE_STATS_KEYS) {
    stats.attemptsByTone[key] = readCount(attemptsRaw[key]);
    stats.missesByTone[key] = readCount(missesRaw[key]);
  }
  stats.attemptsByPair = readCountMap(raw.attemptsByPair);
  stats.missesByPair = readCountMap(raw.missesByPair);
  return stats;
}

export function parseToneDrillStats(text: string | null): ToneDrillStats {
  if (text === null) return emptyToneDrillStats();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return emptyToneDrillStats();
  }
  return normalizeToneDrillStats(raw);
}

export function serializeToneDrillStats(stats: ToneDrillStats): string {
  return JSON.stringify(normalizeToneDrillStats(stats));
}

export function loadToneDrillStats(
  storage: StorageLike,
  key = TONE_DRILLS_KEY,
): ToneDrillStats {
  let text: string | null = null;
  try {
    text = storage.getItem(key);
  } catch {
    return emptyToneDrillStats();
  }
  return parseToneDrillStats(text);
}

export function saveToneDrillStats(
  storage: StorageLike,
  stats: ToneDrillStats,
  key = TONE_DRILLS_KEY,
): ToneDrillStats {
  const serialized = serializeToneDrillStats(stats);
  storage.setItem(key, serialized);
  return parseToneDrillStats(serialized);
}
