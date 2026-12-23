export type HelpLanguage = 'es' | 'en';

export interface HelpSettings {
  language: HelpLanguage;
  hoverThresholdMs: number;
}

export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const HELP_SETTINGS_KEY = 'fuxi-yuxi:help-settings';
export const HELP_HOVER_THRESHOLD_MIN_MS = 300;
export const HELP_HOVER_THRESHOLD_MAX_MS = 10000;

export const DEFAULT_HELP_SETTINGS: Readonly<HelpSettings> = {
  language: 'es',
  hoverThresholdMs: 1500,
};

function isHelpLanguage(value: unknown): value is HelpLanguage {
  return value === 'es' || value === 'en';
}

function isPositiveFinite(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= HELP_HOVER_THRESHOLD_MIN_MS &&
    value <= HELP_HOVER_THRESHOLD_MAX_MS
  );
}

function normalizeHelpSettings(value: Partial<Record<keyof HelpSettings, unknown>>): HelpSettings {
  return {
    language: isHelpLanguage(value.language)
      ? value.language
      : DEFAULT_HELP_SETTINGS.language,
    hoverThresholdMs: isPositiveFinite(value.hoverThresholdMs)
      ? value.hoverThresholdMs
      : DEFAULT_HELP_SETTINGS.hoverThresholdMs,
  };
}

export function parseHelpSettings(text: string | null): HelpSettings {
  if (text === null) return normalizeHelpSettings({});
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return normalizeHelpSettings({});
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return normalizeHelpSettings({});
  }
  return normalizeHelpSettings(raw as Record<string, unknown>);
}

export function serializeHelpSettings(settings: HelpSettings): string {
  return JSON.stringify(
    normalizeHelpSettings(settings as unknown as Record<string, unknown>),
  );
}

export function loadHelpSettings(
  storage: SettingsStorage,
  key = HELP_SETTINGS_KEY,
): HelpSettings {
  return parseHelpSettings(storage.getItem(key));
}

export function saveHelpSettings(
  storage: SettingsStorage,
  settings: HelpSettings,
  key = HELP_SETTINGS_KEY,
): HelpSettings {
  const normalized = parseHelpSettings(serializeHelpSettings(settings));
  storage.setItem(key, serializeHelpSettings(normalized));
  return normalized;
}
