export interface ExtraSettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const PINYIN_MODE_KEY = 'fuxi-yuxi:pinyin-mode';
export const GRADING_MODE_KEY = 'fuxi-yuxi:grading-mode';
export const VOICE_WORDMATCH_KEY = 'fuxi-yuxi:voice-wordmatch';

export type PinyinMode = 'all' | 'difficult' | 'tones';
export const PINYIN_MODES: readonly PinyinMode[] = ['all', 'difficult', 'tones'];
export const DEFAULT_PINYIN_MODE: PinyinMode = 'tones';

export type GradingMode = '2' | '4';
export const GRADING_MODES: readonly GradingMode[] = ['2', '4'];
export const DEFAULT_GRADING_MODE: GradingMode = '2';

export type VoiceWordmatch = 'on' | 'off';
export const DEFAULT_VOICE_WORDMATCH: VoiceWordmatch = 'off';

export const TOUCH_LONG_PRESS_MS = 600;

export const AUDIO_MIRROR_FILES = 8;
export const AUDIO_MIRROR_BYTES = 9_355_590;

export function parsePinyinMode(raw: string | null | undefined): PinyinMode {
  return raw === 'all' || raw === 'difficult' || raw === 'tones'
    ? raw
    : DEFAULT_PINYIN_MODE;
}

export function parseGradingMode(raw: string | null | undefined): GradingMode {
  return raw === '2' || raw === '4' ? raw : DEFAULT_GRADING_MODE;
}

export function parseVoiceWordmatch(
  raw: string | null | undefined,
): VoiceWordmatch {
  return raw === 'on' || raw === 'off' ? raw : DEFAULT_VOICE_WORDMATCH;
}

function safeRead(
  storage: ExtraSettingsStorage,
  key: string,
): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

export function loadPinyinMode(
  storage: ExtraSettingsStorage,
  key = PINYIN_MODE_KEY,
): PinyinMode {
  return parsePinyinMode(safeRead(storage, key));
}

export function savePinyinMode(
  storage: ExtraSettingsStorage,
  mode: PinyinMode,
  key = PINYIN_MODE_KEY,
): PinyinMode {
  const normalized = parsePinyinMode(mode);
  storage.setItem(key, normalized);
  return normalized;
}

export function loadGradingMode(
  storage: ExtraSettingsStorage,
  key = GRADING_MODE_KEY,
): GradingMode {
  return parseGradingMode(safeRead(storage, key));
}

export function saveGradingMode(
  storage: ExtraSettingsStorage,
  mode: GradingMode,
  key = GRADING_MODE_KEY,
): GradingMode {
  const normalized = parseGradingMode(mode);
  storage.setItem(key, normalized);
  return normalized;
}

export function loadVoiceWordmatch(
  storage: ExtraSettingsStorage,
  key = VOICE_WORDMATCH_KEY,
): VoiceWordmatch {
  return parseVoiceWordmatch(safeRead(storage, key));
}

export function saveVoiceWordmatch(
  storage: ExtraSettingsStorage,
  value: VoiceWordmatch,
  key = VOICE_WORDMATCH_KEY,
): VoiceWordmatch {
  const normalized = parseVoiceWordmatch(value);
  storage.setItem(key, normalized);
  return normalized;
}

export function offlineStatusLabel(
  hasServiceWorkerController: boolean,
): '离线就绪' | '在线' {
  return hasServiceWorkerController ? '离线就绪' : '在线';
}

export function formatAudioMirrorNote(
  bytes = AUDIO_MIRROR_BYTES,
  files = AUDIO_MIRROR_FILES,
): string {
  const megabytes = (bytes / 1_000_000).toFixed(1);
  return `音频镜像：${files} 个文件 · 约 ${megabytes} MB`;
}
