#!/usr/bin/env node

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const sourceDir = path.join(repoRoot, 'content', 'lessons');
const targetDir = path.join(repoRoot, 'apps', 'web', 'src', 'generated', 'lessons');

function usage() {
  console.log('Usage: node scripts/sync-lessons.mjs');
  console.log('');
  console.log('Copies content/lessons/*.json byte-identically into');
  console.log('apps/web/src/generated/lessons/ for the Astro app to consume.');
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
