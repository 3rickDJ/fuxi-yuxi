import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HOVER_THRESHOLD_MAX_MS,
  HOVER_THRESHOLD_MIN_MS,
  parseSettingsForm,
} from './settings-form.ts';

test('accepts valid language and threshold inputs including both bounds', () => {
  assert.deepEqual(
    parseSettingsForm({ language: 'es', hoverThresholdMs: '1500' }),
    { ok: true, settings: { language: 'es', hoverThresholdMs: 1500 } },
  );
  assert.deepEqual(
    parseSettingsForm({
      language: 'en',
      hoverThresholdMs: ` ${HOVER_THRESHOLD_MIN_MS} `,
    }),
    {
      ok: true,
      settings: { language: 'en', hoverThresholdMs: HOVER_THRESHOLD_MIN_MS },
    },
  );
  assert.deepEqual(
    parseSettingsForm({
      language: 'en',
      hoverThresholdMs: String(HOVER_THRESHOLD_MAX_MS),
    }),
    {
      ok: true,
      settings: { language: 'en', hoverThresholdMs: HOVER_THRESHOLD_MAX_MS },
    },
  );
});

test('rejects unknown languages, non-integers and out-of-range thresholds', () => {
  assert.deepEqual(
    parseSettingsForm({ language: 'fr', hoverThresholdMs: '1500' }),
    { ok: false, field: 'language', message: '帮助语言无效' },
  );
  const cases: ReadonlyArray<readonly [string, string]> = [
    ['abc', '请输入整数毫秒'],
    ['1500.5', '请输入整数毫秒'],
    ['', '请输入整数毫秒'],
    [
      String(HOVER_THRESHOLD_MIN_MS - 1),
      `悬停时间需在 ${HOVER_THRESHOLD_MIN_MS} 到 ${HOVER_THRESHOLD_MAX_MS} 毫秒之间`,
    ],
    [
      String(HOVER_THRESHOLD_MAX_MS + 1),
      `悬停时间需在 ${HOVER_THRESHOLD_MIN_MS} 到 ${HOVER_THRESHOLD_MAX_MS} 毫秒之间`,
    ],
  ];
  for (const [raw, message] of cases) {
    assert.deepEqual(
      parseSettingsForm({ language: 'es', hoverThresholdMs: raw }),
      { ok: false, field: 'hoverThresholdMs', message },
    );
  }
});
