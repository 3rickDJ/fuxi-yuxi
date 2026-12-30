import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptsDir, '..');
const syncCli = path.join(scriptsDir, 'sync-lessons.mjs');
const validatorCli = path.join(scriptsDir, 'validate-lessons.mjs');
const schemaPath = path.join(repoRoot, 'content', 'schema', 'lesson.schema.json');
const fixturesDir = path.join(scriptsDir, '__fixtures__');

function output(result) {
  return (result.stdout ?? '') + (result.stderr ?? '');
}

function scratchRoot(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'fuxi-sync-lessons-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, 'scripts'), { recursive: true });
  mkdirSync(path.join(root, 'content', 'schema'), { recursive: true });
  mkdirSync(path.join(root, 'content', 'lessons'), { recursive: true });
  writeFileSync(path.join(root, 'scripts', 'sync-lessons.mjs'), readFileSync(syncCli));
  writeFileSync(path.join(root, 'scripts', 'validate-lessons.mjs'), readFileSync(validatorCli));
  writeFileSync(path.join(root, 'content', 'schema', 'lesson.schema.json'), readFileSync(schemaPath));
  return root;
}

function runSync(root) {
  return spawnSync(process.execPath, [path.join(root, 'scripts', 'sync-lessons.mjs')], {
    cwd: root,
    encoding: 'utf8',
  });
}

test('validates lessons and copies them into apps/web/src/generated/lessons', (t) => {
  const root = scratchRoot(t);
  copyFileSync(
    path.join(fixturesDir, 'valid-lesson.json'),
    path.join(root, 'content', 'lessons', '17-lesson.json'),
  );

  const result = runSync(root);
  assert.equal(result.status, 0, output(result));
  assert.match(output(result), /content\/lessons\/17-lesson\.json: valid \(0 errors\)/);
  assert.ok(
    existsSync(path.join(root, 'apps', 'web', 'src', 'generated', 'lessons', '17-lesson.json')),
    'expected the lesson to be copied after validation',
  );
});

test('exits non-zero and copies nothing when a lesson fails validation', (t) => {
  const root = scratchRoot(t);
  copyFileSync(
    path.join(fixturesDir, 'invalid-missing-required.json'),
    path.join(root, 'content', 'lessons', '17-invalid.json'),
  );

  const result = runSync(root);
  assert.notEqual(result.status, 0, output(result));
  assert.match(output(result), /content\/lessons\/17-invalid\.json: invalid/);
  assert.ok(
    !existsSync(path.join(root, 'apps', 'web', 'src', 'generated', 'lessons', '17-invalid.json')),
    'should not copy lessons when validation fails',
  );
});
