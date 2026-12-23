import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HELP_SETTINGS,
  HELP_SETTINGS_KEY,
  loadHelpSettings,
  parseHelpSettings,
  saveHelpSettings,
  serializeHelpSettings,
  type HelpSettings,
  type SettingsStorage,
} from './help-settings.ts';

interface MemoryStorage extends SettingsStorage {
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

test('defaults are Spanish help with a 1500 ms hover threshold', () => {
  assert.deepEqual(DEFAULT_HELP_SETTINGS, {
    language: 'es',
    hoverThresholdMs: 1500,
  });
  assert.deepEqual(parseHelpSettings(null), DEFAULT_HELP_SETTINGS);
});

test('valid settings round-trip through JSON', () => {
  const settings: HelpSettings = { language: 'en', hoverThresholdMs: 2200 };

  assert.equal(
    serializeHelpSettings(settings),
    JSON.stringify({ language: 'en', hoverThresholdMs: 2200 }),
  );
  assert.deepEqual(parseHelpSettings(serializeHelpSettings(settings)), settings);
});

test('corrupted or invalid storage falls back to safe defaults per field', () => {
  assert.deepEqual(parseHelpSettings('not json'), DEFAULT_HELP_SETTINGS);
  assert.deepEqual(parseHelpSettings('null'), DEFAULT_HELP_SETTINGS);
  assert.deepEqual(parseHelpSettings('[]'), DEFAULT_HELP_SETTINGS);
  assert.deepEqual(
    parseHelpSettings(JSON.stringify({ language: 'fr', hoverThresholdMs: -5 })),
    DEFAULT_HELP_SETTINGS,
  );
  assert.deepEqual(
    parseHelpSettings(JSON.stringify({ language: 'en', hoverThresholdMs: 'slow' })),
    { language: 'en', hoverThresholdMs: 1500 },
  );
  assert.deepEqual(
    parseHelpSettings(JSON.stringify({ language: 'es', hoverThresholdMs: 0 })),
    DEFAULT_HELP_SETTINGS,
  );
});

test('load and save persist help language and hover threshold in localStorage', () => {
  const storage = memoryStorage();
  const initial = loadHelpSettings(storage);
  assert.deepEqual(initial, DEFAULT_HELP_SETTINGS);

  const saved = saveHelpSettings(storage, {
    language: 'en',
    hoverThresholdMs: 1800,
  });

  assert.deepEqual(saved, { language: 'en', hoverThresholdMs: 1800 });
  assert.deepEqual(loadHelpSettings(storage), saved);
  assert.equal(
    storage.map.get(HELP_SETTINGS_KEY),
    JSON.stringify({ language: 'en', hoverThresholdMs: 1800 }),
  );
});

test('save normalizes invalid input before persisting', () => {
  const storage = memoryStorage();
  const saved = saveHelpSettings(storage, {
    language: 'fr',
    hoverThresholdMs: Number.NaN,
  } as unknown as HelpSettings);

  assert.deepEqual(saved, DEFAULT_HELP_SETTINGS);
  assert.deepEqual(loadHelpSettings(storage), DEFAULT_HELP_SETTINGS);

  const partial = saveHelpSettings(memoryStorage(), {
    language: 'es',
    hoverThresholdMs: 900,
  });
  assert.deepEqual(partial, { language: 'es', hoverThresholdMs: 900 });
});

test('hover thresholds outside the allowed range fall back to the default', () => {
  assert.deepEqual(
    parseHelpSettings(JSON.stringify({ language: 'en', hoverThresholdMs: 299 })),
    { language: 'en', hoverThresholdMs: 1500 },
  );
  assert.deepEqual(
    parseHelpSettings(JSON.stringify({ language: 'en', hoverThresholdMs: 10001 })),
    { language: 'en', hoverThresholdMs: 1500 },
  );
  assert.deepEqual(
    parseHelpSettings(JSON.stringify({ language: 'en', hoverThresholdMs: 300 })),
    { language: 'en', hoverThresholdMs: 300 },
  );
  assert.deepEqual(
    parseHelpSettings(JSON.stringify({ language: 'en', hoverThresholdMs: 10000 })),
    { language: 'en', hoverThresholdMs: 10000 },
  );
});
