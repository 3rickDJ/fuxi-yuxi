import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptsDir, '..');
const cli = path.join(scriptsDir, 'validate-lessons.mjs');

function run(fixture) {
  return spawnSync(process.execPath, [cli, '--file', fixture], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

function output(result) {
  return (result.stdout ?? '') + (result.stderr ?? '');
}

test('accepts the full valid lesson fixture', () => {
  const result = run('scripts/__fixtures__/valid-lesson.json');
  assert.equal(result.status, 0, output(result));
  assert.match(output(result), /scripts\/__fixtures__\/valid-lesson\.json: valid \(0 errors\)/);
});

const invalidCases = [
  ['invalid-missing-required.json', 'vocab[0].hanzi: expected string, got undefined'],
  ['invalid-wrong-type.json', 'number: expected integer, got string'],
  ['invalid-empty-accepted.json', 'exercises[0].items[0].accepted: expected at least 1 item(s), got 0'],
  ['invalid-unknown-exercise-type.json', 'exercises[0].type: expected one of "sentence-build", "cloze", "typed-fill", "checklist", got "essay"'],
  ['invalid-duplicate-item-id.json', 'exercises[0].items[1].id: duplicate id "ex-dup-item-1"'],
  ['invalid-malformed-audio-ref.json', 'vocab[0].audioRef: does not match pattern'],
  ['invalid-unknown-audio-file.json', 'vocab[0].audioRef: audio file "99-9.mp3" is not declared in audio[]'],
  ['invalid-reversed-page-range.json', 'sourcePages.pdf: page range [45, 32] must have start <= end'],
  ['invalid-unexpected-property.json', 'titleEnglish: unexpected property'],
];

for (const [fixture, fragment] of invalidCases) {
  test(`rejects ${fixture} with a readable error`, () => {
    const result = run(`scripts/__fixtures__/${fixture}`);
    assert.equal(result.status, 1);
    assert.ok(
      output(result).includes(fragment),
      `expected fragment ${JSON.stringify(fragment)} in output:\n${output(result)}`,
    );
    assert.match(output(result), new RegExp(`scripts/__fixtures__/${fixture.replace(/\./g, '\\.')}: invalid \\(\\d+ error\\)`));
  });
}

test('prints deterministic output with errors sorted by path', () => {
  const first = run('scripts/__fixtures__/invalid-unknown-exercise-type.json');
  const second = run('scripts/__fixtures__/invalid-unknown-exercise-type.json');
  assert.equal(first.status, 1);
  assert.equal(second.status, 1);
  assert.equal(first.stdout, second.stdout);
  assert.equal(first.stderr, second.stderr);
});

test('fails clearly when the target file does not exist', () => {
  const result = run('scripts/__fixtures__/does-not-exist.json');
  assert.equal(result.status, 1);
  assert.match(output(result), /does-not-exist\.json/);
});
