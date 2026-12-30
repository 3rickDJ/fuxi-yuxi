#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const sourceDir = path.join(repoRoot, 'content', 'lessons');
const targetDir = path.join(repoRoot, 'apps', 'web', 'src', 'generated', 'lessons');
const validatorPath = path.join(scriptDir, 'validate-lessons.mjs');

function usage() {
  console.log('Usage: node scripts/sync-lessons.mjs');
  console.log('');
  console.log('Validates every content/lessons/*.json with scripts/validate-lessons.mjs,');
  console.log('then copies them byte-identically into apps/web/src/generated/lessons/');
  console.log('for the Astro app to consume. Exits non-zero without copying if any');
  console.log('lesson fails validation.');
}

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  usage();
  process.exit(0);
}

const lessonFiles = readdirSync(sourceDir, { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
  .map((entry) => entry.name)
  .sort();

if (lessonFiles.length === 0) {
  console.error(`No lesson JSON files found in ${path.relative(repoRoot, sourceDir)}`);
  process.exit(1);
}

const validation = spawnSync(process.execPath, [validatorPath], {
  cwd: repoRoot,
  encoding: 'utf8',
});
if (validation.stdout) process.stdout.write(validation.stdout);
if (validation.stderr) process.stderr.write(validation.stderr);
if (validation.error) {
  console.error(`cannot run lesson validator: ${validation.error.message}`);
  process.exit(1);
}
if (validation.status !== 0) {
  console.error('lesson validation failed; refusing to sync lessons');
  process.exit(validation.status ?? 1);
}

mkdirSync(targetDir, { recursive: true });

for (const fileName of lessonFiles) {
  const sourcePath = path.join(sourceDir, fileName);
  const targetPath = path.join(targetDir, fileName);
  writeFileSync(targetPath, readFileSync(sourcePath));
  console.log(
    `copied ${path.relative(repoRoot, sourcePath)} -> ${path.relative(repoRoot, targetPath)}`,
  );
}

console.log(
  `synced ${lessonFiles.length} lesson file(s) to ${path.relative(repoRoot, targetDir)}`,
);
