#!/usr/bin/env node
// Zero-dependency mirror of the audio manifest into gitignored
// apps/web/public/audio/ (Node 24, ESM). Downloads each manifest entry from
// Google Drive at build time, validates it and renames it into place; the app
// never fetches from Drive at runtime (PRD §12 D5).

import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');

export const DEFAULT_DOWNLOAD_URL_TEMPLATE = 'https://drive.google.com/uc?export=download&id={id}';
export const DEFAULT_MANIFEST = path.join('content', 'audio', 'manifest.json');
export const DEFAULT_AUDIO_DIR = path.join('apps', 'web', 'public', 'audio');
export const MIN_AUDIO_BYTES = 1024;

const GITIGNORED_AUDIO_REL = DEFAULT_AUDIO_DIR;

const USAGE = `Usage: node scripts/fetch-audio.mjs [--only <prefix>] [--force] [--dir <path>] [--manifest <path>]

Mirrors manifest audio files into the gitignored public/audio directory.
  --only <prefix>   only fetch manifest files whose name starts with <prefix> (e.g. --only 17-)
  --force           re-download files that already exist and validate
  --dir <path>      output directory (default: ${DEFAULT_AUDIO_DIR}; inside the repo only the gitignored ${DEFAULT_AUDIO_DIR} is accepted)
  --manifest <path> manifest path (default: ${DEFAULT_MANIFEST})
Exit code 0 when every selected file was downloaded or skipped, 1 when any file failed.`;

// Confirmed against the live mp3s: MPEG frame sync (0xFF 0xFB for MPEG1 Layer III)
// or an ID3 tag. HTML error pages and text files fail this check.
export function isAudioBuffer(buf) {
  if (!buf || buf.length < 4) return false;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true; // "ID3"
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) {
    const version = (buf[1] >> 3) & 0x03;
    const layer = (buf[1] >> 1) & 0x03;
    return version !== 1 && layer !== 0;
  }
  return false;
}

export function validateAudioBytes(buf) {
  if (buf.length <= MIN_AUDIO_BYTES) {
    return {
      ok: false,
      reason: `file is ${buf.length} bytes, expected more than ${MIN_AUDIO_BYTES}`,
    };
  }
  if (!isAudioBuffer(buf)) {
    return { ok: false, reason: 'file does not look like audio (no ID3 tag or MPEG frame sync)' };
  }
  return { ok: true };
}

export async function fetchBytes(url) {
  if (url.startsWith('file://')) {
    return readFileSync(fileURLToPath(url));
  }
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  } catch (error) {
    throw new Error(`download failed: ${error.message}`);
  }
  if (!response.ok) {
    throw new Error(`download failed: HTTP ${response.status} ${response.statusText}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

function parseArgs(argv) {
  const options = { only: null, force: false, dir: DEFAULT_AUDIO_DIR, manifest: DEFAULT_MANIFEST, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--only' || arg === '--dir' || arg === '--manifest') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`missing value for ${arg}`);
      }
      options[arg.slice(2)] = value;
      i += 1;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return options;
}

function loadManifest(manifestPath) {
  let raw;
  try {
    raw = readFileSync(manifestPath, 'utf8');
  } catch (error) {
    throw new Error(`cannot read manifest ${manifestPath}: ${error.message}`);
  }
  let manifest;
  try {
    manifest = JSON.parse(raw);
  } catch (error) {
    throw new Error(`manifest ${manifestPath} is not valid JSON: ${error.message}`);
  }
  if (!manifest || !Array.isArray(manifest.files)) {
    throw new Error(`manifest ${manifestPath} has no files array`);
  }
  const template = manifest.source?.downloadUrlTemplate ?? DEFAULT_DOWNLOAD_URL_TEMPLATE;
  if (typeof template !== 'string' || !template.includes('{id}')) {
    throw new Error(`manifest ${manifestPath} source.downloadUrlTemplate must contain {id}`);
  }
  const files = [];
  for (const entry of manifest.files) {
    if (!entry || typeof entry.file !== 'string' || typeof entry.driveId !== 'string') {
      throw new Error(`manifest ${manifestPath} has a malformed entry: ${JSON.stringify(entry)}`);
    }
    if (path.isAbsolute(entry.file) || entry.file.split('/').includes('..')) {
      throw new Error(`manifest ${manifestPath} entry file "${entry.file}" must stay inside the audio directory`);
    }
    files.push({ file: entry.file, driveId: entry.driveId });
  }
  return { template, files };
}

function assertAudioDir(outDir) {
  const rel = path.relative(repoRoot, outDir);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return; // outside the repository
  const allowed = GITIGNORED_AUDIO_REL.split(path.sep);
  const parts = rel.split(path.sep);
  const insideAllowed =
    parts.length >= allowed.length && allowed.every((part, i) => parts[i] === part);
  if (!insideAllowed) {
    throw new Error(
      `refusing to write audio inside the repository outside the gitignored ${DEFAULT_AUDIO_DIR}/ directory (got ${rel || '.'})`,
    );
  }
}

async function fetchOne({ file, driveId }, { template, outDir, force }) {
  const dest = path.join(outDir, file);
  if (!force && existsSync(dest)) {
    const existing = readFileSync(dest);
    const check = validateAudioBytes(existing);
    if (check.ok) {
      return { status: 'skipped', bytes: existing.length };
    }
  }
  const url = template.replaceAll('{id}', encodeURIComponent(driveId));
  const bytes = await fetchBytes(url);
  const check = validateAudioBytes(bytes);
  if (!check.ok) {
    return { status: 'failed', reason: check.reason };
  }
  mkdirSync(path.dirname(dest), { recursive: true });
  const tmpPath = `${dest}.tmp-${process.pid}`;
  try {
    writeFileSync(tmpPath, bytes);
    renameSync(tmpPath, dest);
  } catch (error) {
    try {
      unlinkSync(tmpPath);
    } catch {
      // temp file was never created
    }
    throw error;
  }
  return { status: 'downloaded', bytes: bytes.length };
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`fetch-audio: ${error.message}\n\n${USAGE}`);
    process.exitCode = 1;
    return;
  }
  if (options.help) {
    console.log(USAGE);
    return;
  }

  try {
    const outDir = path.resolve(process.cwd(), options.dir);
    assertAudioDir(outDir);
    const manifestPath = path.resolve(process.cwd(), options.manifest);
    const { template, files } = loadManifest(manifestPath);
    const selected = options.only ? files.filter((f) => f.file.startsWith(options.only)) : files;
    if (selected.length === 0) {
      throw new Error(
        options.only
          ? `no manifest entries start with "${options.only}" (${files.length} in manifest)`
          : `manifest ${options.manifest} lists no files`,
      );
    }
    mkdirSync(outDir, { recursive: true });

    let downloaded = 0;
    let skipped = 0;
    let failed = 0;
    for (const entry of selected) {
      let result;
      try {
        result = await fetchOne(entry, { template, outDir, force: options.force });
      } catch (error) {
        result = { status: 'failed', reason: error.message };
      }
      if (result.status === 'downloaded') {
        downloaded += 1;
        console.log(`downloaded ${entry.file} (${result.bytes} bytes)`);
      } else if (result.status === 'skipped') {
        skipped += 1;
        console.log(`skipped ${entry.file} (already valid, ${result.bytes} bytes)`);
      } else {
        failed += 1;
        console.error(`FAILED ${entry.file}: ${result.reason}`);
      }
    }
    console.log(`summary: downloaded ${downloaded}, skipped ${skipped}, failed ${failed}`);
    if (failed > 0) process.exitCode = 1;
  } catch (error) {
    console.error(`fetch-audio: ${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
