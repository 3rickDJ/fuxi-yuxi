#!/usr/bin/env node
// Zero-dependency Google Drive public folder listing → content/audio/manifest.json
// (Node 24, ESM). The folder is listed through the unauthenticated
// embeddedfolderview endpoint; the manifest records each file name and Drive id
// so scripts/fetch-audio.mjs can mirror the mp3s into gitignored
// apps/web/public/audio/ at build time (PRD §12 D5).

import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { DEFAULT_DOWNLOAD_URL_TEMPLATE } from './fetch-audio.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');

export const DEFAULT_FOLDER_ID = '1OtnqKG1rO96JR0HSqzL6uZpsMIoJDjhi';
export const MANIFEST_SOURCE_KIND = 'google-drive-public-folder';
export const DEFAULT_OUT = path.join('content', 'audio', 'manifest.json');

const LISTING_URL = (folderId) =>
  `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;

const USAGE = `Usage: node scripts/resolve-audio.mjs [--folder <id>] [--out <path>] [--from <html-file>]

Lists a public Google Drive folder and writes the audio manifest.
  --folder <id>   Drive folder id (default: ${DEFAULT_FOLDER_ID})
  --out <path>    manifest path (default: ${DEFAULT_OUT})
  --from <path>   read a captured listing HTML file instead of the network (offline/testing)
Exit code 0 when the manifest was written, 1 on any failure (nothing is written then).`;

// Confirmed against the live embeddedfolderview response: each entry is
// <div class="flip-entry" id="entry-<FILE_ID>" ...> ... <div class="flip-entry-title">NAME</div>.
const ENTRY_START = '<div class="flip-entry"';
const ENTRY_RE =
  /<div class="flip-entry" id="entry-([A-Za-z0-9_-]+)"[^>]*>[\s\S]*?<div class="flip-entry-title">([\s\S]*?)<\/div>/g;

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function parseListing(html) {
  if (typeof html !== 'string' || html.trim() === '') {
    throw new Error('empty listing: the response body is empty');
  }
  const blocks = html.split(ENTRY_START).length - 1;
  const entries = [];
  for (const match of html.matchAll(ENTRY_RE)) {
    const file = decodeEntities(match[2]).trim();
    if (!file) {
      throw new Error(`malformed listing: entry ${match[1]} has an empty file name`);
    }
    entries.push({ file, driveId: match[1] });
  }
  if (blocks === 0 || entries.length === 0) {
    throw new Error('empty listing: no entries found in the folder response');
  }
  if (entries.length !== blocks) {
    throw new Error(
      `malformed listing: found ${blocks} entry blocks but parsed ${entries.length} (truncated response?)`,
    );
  }
  return entries;
}

export function buildManifest(entries, folderId) {
  const files = entries
    .map(({ file, driveId }) => ({ file, driveId }))
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  return {
    source: {
      kind: MANIFEST_SOURCE_KIND,
      folderId,
      downloadUrlTemplate: DEFAULT_DOWNLOAD_URL_TEMPLATE,
    },
    files,
  };
}

function parseArgs(argv) {
  const options = { folder: DEFAULT_FOLDER_ID, out: DEFAULT_OUT, from: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--folder' || arg === '--out' || arg === '--from') {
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

async function loadHtml(options) {
  if (options.from) {
    return readFileSync(path.resolve(process.cwd(), options.from), 'utf8');
  }
  const url = LISTING_URL(options.folder);
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  } catch (error) {
    throw new Error(`failed to fetch listing for folder ${options.folder}: ${error.message}`);
  }
  if (!response.ok) {
    throw new Error(
      `failed to fetch listing for folder ${options.folder}: HTTP ${response.status} ${response.statusText}`,
    );
  }
  return await response.text();
}

function writeManifestAtomically(outPath, manifest) {
  const dir = path.dirname(outPath);
  mkdirSync(dir, { recursive: true });
  const tmpPath = `${outPath}.tmp-${process.pid}`;
  try {
    writeFileSync(tmpPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    renameSync(tmpPath, outPath);
  } catch (error) {
    try {
      unlinkSync(tmpPath);
    } catch {
      // temp file was never created
    }
    throw error;
  }
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`resolve-audio: ${error.message}\n\n${USAGE}`);
    process.exitCode = 1;
    return;
  }
  if (options.help) {
    console.log(USAGE);
    return;
  }

  try {
    const html = await loadHtml(options);
    const entries = parseListing(html);
    const manifest = buildManifest(entries, options.folder);
    const outPath = path.resolve(process.cwd(), options.out);
    writeManifestAtomically(outPath, manifest);
    const shown = path.relative(process.cwd(), outPath) || outPath;
    console.log(`wrote ${shown}: ${manifest.files.length} files`);
    for (const entry of manifest.files) {
      console.log(`  ${entry.file}\t${entry.driveId}`);
    }
  } catch (error) {
    console.error(`resolve-audio: ${error.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
