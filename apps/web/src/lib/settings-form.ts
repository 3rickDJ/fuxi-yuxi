import {
  HELP_HOVER_THRESHOLD_MAX_MS,
  HELP_HOVER_THRESHOLD_MIN_MS,
  type HelpLanguage,
  type HelpSettings,
} from './help-settings.ts';

export const HOVER_THRESHOLD_MIN_MS = HELP_HOVER_THRESHOLD_MIN_MS;
export const HOVER_THRESHOLD_MAX_MS = HELP_HOVER_THRESHOLD_MAX_MS;

export interface SettingsFormInput {
  language: string;
  hoverThresholdMs: string;
}

export type SettingsFormResult =
  | { ok: true; settings: HelpSettings }
  | {
      ok: false;
      field: 'language' | 'hoverThresholdMs';
      message: string;
    };

export function parseSettingsForm(input: SettingsFormInput): SettingsFormResult {
  if (input.language !== 'es' && input.language !== 'en') {
    return { ok: false, field: 'language', message: '帮助语言无效' };
  }

  const raw = input.hoverThresholdMs.trim();
  if (!/^\d+$/.test(raw)) {
    return {
      ok: false,
      field: 'hoverThresholdMs',
      message: '请输入整数毫秒',
    };
  }

  const value = Number(raw);
  if (
    !Number.isSafeInteger(value) ||
    value < HOVER_THRESHOLD_MIN_MS ||
    value > HOVER_THRESHOLD_MAX_MS
  ) {
    return {
      ok: false,
      field: 'hoverThresholdMs',
      message: `悬停时间需在 ${HOVER_THRESHOLD_MIN_MS} 到 ${HOVER_THRESHOLD_MAX_MS} 毫秒之间`,
    };
  }

  return {
    ok: true,
    settings: {
      language: input.language as HelpLanguage,
      hoverThresholdMs: value,
    },
  };
}
