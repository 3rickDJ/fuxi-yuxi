import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  parseListing,
  buildManifest,
  buildMultiFolderManifest,
  MANIFEST_SOURCE_KIND,
} from './resolve-audio.mjs';
import {
  isAudioBuffer,
  validateAudioBytes,
  MIN_AUDIO_BYTES,
  DEFAULT_DOWNLOAD_URL_TEMPLATE,
} from './fetch-audio.mjs';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptsDir, '..');
const resolveCli = path.join(scriptsDir, 'resolve-audio.mjs');
const fetchCli = path.join(scriptsDir, 'fetch-audio.mjs');
const fixtures = path.join(scriptsDir, '__fixtures__');

const EXPECTED_17 = {
  '17-1.mp3': '1mVaZG4YFnvdzCebCnla7gR8Ncs9brAGE',
  '17-2.mp3': '13pv8QgOuIuqE8GTAij2e9cg_ewKmmlcq',
  '17-3.mp3': '1dsSEeNz8wUX_Y8pO0ijt2vq3Ej89yZAG',
  '17-4.mp3': '1vU0-ChLe8gGPNklk-N1gIwfW5f-n7iKd',
};

const EXPECTED_18 = {
  '18-1.mp3': '10q1ZKz2-vNGfY77zUE2SXVHNXzyU90LB',
  '18-2.mp3': '1O047xphhTo9JJADJ50xGoR7uszfronW6',
  '18-3.mp3': '1hg694Og2ixJ4Dqa7FZpAtv6wG7LgUfuj',
  '18-4.mp3': '1qSqCu4p1Huzoep_3xf2gtYLjCgocHcb7',
};

const EXPECTED_TRACK_COUNTS = new Map([
  [1, 4],
  [2, 4],
  [3, 5],
  [4, 5],
  [5, 4],
  [6, 4],
  [7, 3],
  [8, 3],
  [9, 3],
  [10, 3],
  [11, 5],
  [12, 4],
  [13, 4],
  [14, 4],
  [15, 4],
  [16, 4],
  [17, 4],
  [18, 4],
  [19, 4],
  [20, 4],
]);

function output(result) {
  return (result.stdout ?? '') + (result.stderr ?? '');
}

function scratch(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'fuxi-audio-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function mp3Bytes(size) {
  const buf = Buffer.alloc(size);
  // MPEG1 Layer III frame sync: 0xFF 0xFB (as captured from the live Drive mp3).
  buf[0] = 0xff;
  buf[1] = 0xfb;
  buf[2] = 0x90;
  buf[3] = 0xc4;
  return buf;
}

function runResolve(args) {
  return spawnSync(process.execPath, [resolveCli, ...args], { cwd: repoRoot, encoding: 'utf8' });
}

function runFetch(args) {
  return spawnSync(process.execPath, [fetchCli, ...args], { cwd: repoRoot, encoding: 'utf8' });
}

// ---------------------------------------------------------------------------
// resolve-audio.mjs — parser against the real captured listing
// ---------------------------------------------------------------------------

test('parseListing extracts the four Lesson 17 files with the exact Drive ids', () => {
  const html = readFileSync(path.join(fixtures, 'embeddedfolderview-mp3.html'), 'utf8');
  const entries = parseListing(html);
  assert.equal(entries.length, 40);
  const byFile = new Map(entries.map((e) => [e.file, e.driveId]));
  for (const [file, driveId] of Object.entries(EXPECTED_17)) {
    assert.equal(byFile.get(file), driveId, `unexpected drive id for ${file}`);
  }
});

test('parseListing rejects an empty listing', () => {
  const html = readFileSync(path.join(fixtures, 'embeddedfolderview-empty.html'), 'utf8');
  assert.throws(() => parseListing(html), /empty/i);
});

test('parseListing rejects a truncated listing', () => {
  const html = readFileSync(path.join(fixtures, 'embeddedfolderview-truncated.html'), 'utf8');
  assert.throws(() => parseListing(html), /malformed/i);
});

test('buildManifest is deterministic, sorted by file name, and carries the source descriptor', () => {
  const html = readFileSync(path.join(fixtures, 'embeddedfolderview-mp3.html'), 'utf8');
  const entries = parseListing(html);
  const first = buildManifest(entries, 'folder-abc');
  const second = buildManifest([...entries].reverse(), 'folder-abc');
  assert.equal(JSON.stringify(first, null, 2), JSON.stringify(second, null, 2));
  assert.deepEqual(first.source, {
    kind: MANIFEST_SOURCE_KIND,
    folderId: 'folder-abc',
    downloadUrlTemplate: DEFAULT_DOWNLOAD_URL_TEMPLATE,
  });
  const names = first.files.map((f) => f.file);
  assert.deepEqual(names, [...names].sort());
  assert.equal(first.files.length, 40);
  for (const entry of first.files) {
    assert.deepEqual(Object.keys(entry).sort(), ['driveId', 'file']);
  }
});

test('buildMultiFolderManifest merges folders deterministically and records all folder ids', () => {
  const html = readFileSync(path.join(fixtures, 'embeddedfolderview-mp3.html'), 'utf8');
  const xia = parseListing(html);
  const shang = [
    { file: '15-4.mp3', driveId: 'shang-15-4' },
    { file: '01-1.mp3', driveId: 'shang-01-1' },
    { file: '00 汉语教程（第3版）第一册 上.mp3', driveId: 'shang-intro' },
  ];
  const manifest = buildMultiFolderManifest([
    { folderId: 'folder-xia', entries: xia },
    { folderId: 'folder-shang', entries: shang },
  ]);
  assert.deepEqual(manifest.source, {
    kind: MANIFEST_SOURCE_KIND,
    folderId: 'folder-xia',
    folderIds: ['folder-xia', 'folder-shang'],
    downloadUrlTemplate: DEFAULT_DOWNLOAD_URL_TEMPLATE,
  });
  const names = manifest.files.map((entry) => entry.file);
  assert.deepEqual(names, [...names].sort());
  assert.equal(manifest.files.length, 43);
  assert.ok(names.includes('01-1.mp3'));

  const reversed = buildMultiFolderManifest([
    { folderId: 'folder-xia', entries: [...xia].reverse() },
    { folderId: 'folder-shang', entries: [...shang].reverse() },
  ]);
  assert.equal(JSON.stringify(manifest, null, 2), JSON.stringify(reversed, null, 2));
});

test('resolve-audio CLI writes a byte-identical manifest for the same fixture', (t) => {
  const dir = scratch(t);
  const a = path.join(dir, 'a.json');
  const b = path.join(dir, 'b.json');
  const fixture = path.join(fixtures, 'embeddedfolderview-mp3.html');
  const r1 = runResolve(['--from', fixture, '--folder', 'folder-abc', '--out', a]);
  const r2 = runResolve(['--from', fixture, '--folder', 'folder-abc', '--out', b]);
  assert.equal(r1.status, 0, output(r1));
  assert.equal(r2.status, 0, output(r2));
  assert.equal(readFileSync(a, 'utf8'), readFileSync(b, 'utf8'));
  assert.match(output(r1), /wrote .*a\.json: 40 files/);
  assert.match(output(r1), /17-1\.mp3\s+1mVaZG4YFnvdzCebCnla7gR8Ncs9brAGE/);
  const manifest = JSON.parse(readFileSync(a, 'utf8'));
  assert.equal(manifest.source.folderId, 'folder-abc');
  assert.ok(!readFileSync(a, 'utf8').match(/"(generatedAt|timestamp|fetchedAt)"/));
});

test('resolve-audio CLI exits non-zero on an empty listing and writes no manifest', (t) => {
  const dir = scratch(t);
  const out = path.join(dir, 'manifest.json');
  const result = runResolve([
    '--from',
    path.join(fixtures, 'embeddedfolderview-empty.html'),
    '--out',
    out,
  ]);
  assert.notEqual(result.status, 0);
  assert.match(output(result), /empty/i);
  assert.equal(existsSync(out), false);
  assert.deepEqual(readdirSync(dir), []);
});

test('resolve-audio CLI exits non-zero on a truncated listing and writes no manifest', (t) => {
  const dir = scratch(t);
  const out = path.join(dir, 'manifest.json');
  const result = runResolve([
    '--from',
    path.join(fixtures, 'embeddedfolderview-truncated.html'),
    '--out',
    out,
  ]);
  assert.notEqual(result.status, 0);
  assert.match(output(result), /malformed/i);
  assert.equal(existsSync(out), false);
  assert.deepEqual(readdirSync(dir), []);
});

test('committed manifest covers lessons 1-20 with live Drive ids and preserves existing entries', () => {
  const manifest = JSON.parse(
    readFileSync(path.join(repoRoot, 'content', 'audio', 'manifest.json'), 'utf8'),
  );
  assert.equal(manifest.source.kind, MANIFEST_SOURCE_KIND);
  assert.equal(manifest.source.downloadUrlTemplate, DEFAULT_DOWNLOAD_URL_TEMPLATE);
  assert.ok(Array.isArray(manifest.files));

  const names = manifest.files.map((entry) => entry.file);
  assert.deepEqual(names, [...names].sort());
  assert.equal(new Set(names).size, names.length);
  assert.equal(manifest.files.length, 100);

  const counts = new Map();
  for (const entry of manifest.files) {
    assert.deepEqual(Object.keys(entry).sort(), ['driveId', 'file']);
    assert.ok(entry.driveId.length > 0, `empty driveId for ${entry.file}`);
    assert.match(entry.driveId, /^[A-Za-z0-9_-]+$/);
    const match = /^(\d{2})-(\d+)\.mp3$/.exec(entry.file);
    if (match) {
      const lesson = Number(match[1]);
      counts.set(lesson, (counts.get(lesson) ?? 0) + 1);
    }
  }
  for (const [lesson, expected] of EXPECTED_TRACK_COUNTS) {
    assert.equal(counts.get(lesson), expected, `unexpected track count for lesson ${lesson}`);
  }
  assert.equal(names.includes('22-4.mp3'), false);
  assert.ok(names.includes('00 汉语教程（第3版）第一册 上.mp3'));
  assert.ok(names.includes('00 汉语教程 第三版 第一册 下.mp3'));

  const byFile = new Map(manifest.files.map((entry) => [entry.file, entry.driveId]));
  for (const expected of [EXPECTED_17, EXPECTED_18]) {
    for (const [file, driveId] of Object.entries(expected)) {
      assert.equal(byFile.get(file), driveId, `unexpected drive id for ${file}`);
    }
  }
});

// ---------------------------------------------------------------------------
// fetch-audio.mjs — audio magic check (pure functions, no network)
// ---------------------------------------------------------------------------

test('isAudioBuffer accepts an MPEG frame sync header and an ID3 tag', () => {
  assert.equal(isAudioBuffer(mp3Bytes(4)), true);
  assert.equal(isAudioBuffer(Buffer.from('ID3\x04\x00\x00\x00\x00\x00\x00', 'latin1')), true);
});

test('isAudioBuffer rejects text and too-short buffers', () => {
  assert.equal(isAudioBuffer(Buffer.from('this is not audio\n', 'utf8')), false);
  assert.equal(isAudioBuffer(Buffer.from('<!DOCTYPE html><html></html>', 'utf8')), false);
  assert.equal(isAudioBuffer(Buffer.alloc(0)), false);
  assert.equal(isAudioBuffer(Buffer.from([0xff])), false);
});

test('validateAudioBytes rejects a tiny mp3 header and accepts audio over the size floor', () => {
  assert.equal(MIN_AUDIO_BYTES, 1024);
  const tiny = validateAudioBytes(mp3Bytes(512));
  assert.equal(tiny.ok, false);
  assert.match(tiny.reason, /512 bytes/);
  const text = validateAudioBytes(Buffer.alloc(2048, 0x61));
  assert.equal(text.ok, false);
  assert.match(text.reason, /audio/i);
  const good = validateAudioBytes(mp3Bytes(2048));
  assert.equal(good.ok, true);
});

// ---------------------------------------------------------------------------
// fetch-audio.mjs — CLI behaviour against a local file:// source (offline)
// ---------------------------------------------------------------------------

function writeManifest(dir, template, files) {
  const manifestPath = path.join(dir, 'manifest.json');
  writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        source: { kind: MANIFEST_SOURCE_KIND, folderId: 'test', downloadUrlTemplate: template },
        files,
      },
      null,
      2,
    ) + '\n',
  );
  return manifestPath;
}

test('fetch-audio rejects a non-audio download without network and leaves nothing behind', (t) => {
  const dir = scratch(t);
  const srcDir = path.join(dir, 'src');
  const outDir = path.join(dir, 'out');
  mkdirSync(srcDir);
  mkdirSync(outDir);
  writeFileSync(path.join(srcDir, 'textid.mp3'), 'not audio, just text\n'.repeat(100));
  const manifest = writeManifest(
    dir,
    `file://${srcDir}/{id}`,
    [{ file: '99-1.mp3', driveId: 'textid' }],
  );

  const result = runFetch(['--manifest', manifest, '--dir', outDir]);
  assert.equal(result.status, 1, output(result));
  assert.match(output(result), /99-1\.mp3/);
  assert.match(output(result), /audio/i);
  assert.deepEqual(readdirSync(outDir), []);
  assert.match(output(result), /summary: downloaded 0, skipped 0, failed 1/);
});

test('fetch-audio downloads audio, skips valid existing files, honours --force and --only', (t) => {
  const dir = scratch(t);
  const srcDir = path.join(dir, 'src');
  const outDir = path.join(dir, 'out');
  mkdirSync(srcDir);
  writeFileSync(path.join(srcDir, 'id17a'), mp3Bytes(4096));
  writeFileSync(path.join(srcDir, 'id18a'), mp3Bytes(4096));
  const manifest = writeManifest(dir, `file://${srcDir}/{id}`, [
    { file: '17-1.mp3', driveId: 'id17a' },
    { file: '18-1.mp3', driveId: 'id18a' },
  ]);

  const first = runFetch(['--manifest', manifest, '--dir', outDir]);
  assert.equal(first.status, 0, output(first));
  assert.match(output(first), /downloaded 17-1\.mp3 \(4096 bytes\)/);
  assert.match(output(first), /downloaded 18-1\.mp3 \(4096 bytes\)/);
  assert.equal(readFileSync(path.join(outDir, '17-1.mp3')).length, 4096);
  assert.equal(readFileSync(path.join(outDir, '18-1.mp3')).length, 4096);

  const second = runFetch(['--manifest', manifest, '--dir', outDir]);
  assert.equal(second.status, 0, output(second));
  assert.match(output(second), /skipped 17-1\.mp3/);
  assert.match(output(second), /skipped 18-1\.mp3/);
  assert.match(output(second), /summary: downloaded 0, skipped 2, failed 0/);

  const forced = runFetch(['--manifest', manifest, '--dir', outDir, '--force', '--only', '17-']);
  assert.equal(forced.status, 0, output(forced));
  assert.match(output(forced), /downloaded 17-1\.mp3/);
  assert.doesNotMatch(output(forced), /18-1\.mp3/);
  assert.match(output(forced), /summary: downloaded 1, skipped 0, failed 0/);
});

test('fetch-audio keeps going after a failure and exits non-zero at the end', (t) => {
  const dir = scratch(t);
  const srcDir = path.join(dir, 'src');
  const outDir = path.join(dir, 'out');
  mkdirSync(srcDir);
  writeFileSync(path.join(srcDir, 'good'), mp3Bytes(4096));
  writeFileSync(path.join(srcDir, 'bad'), 'nope\n'.repeat(500));
  const manifest = writeManifest(dir, `file://${srcDir}/{id}`, [
    { file: '17-1.mp3', driveId: 'bad' },
    { file: '17-2.mp3', driveId: 'good' },
  ]);

  const result = runFetch(['--manifest', manifest, '--dir', outDir]);
  assert.equal(result.status, 1, output(result));
  assert.match(output(result), /17-1\.mp3/);
  assert.match(output(result), /downloaded 17-2\.mp3 \(4096 bytes\)/);
  assert.match(output(result), /summary: downloaded 1, skipped 0, failed 1/);
  assert.deepEqual(readdirSync(outDir), ['17-2.mp3']);
});

test('fetch-audio refuses to write audio outside the gitignored public/audio directory', (t) => {
  const dir = scratch(t);
  const manifest = writeManifest(dir, 'file:///nonexistent/{id}', [
    { file: '17-1.mp3', driveId: 'x' },
  ]);
  const result = runFetch(['--manifest', manifest, '--dir', 'content/audio']);
  assert.notEqual(result.status, 0);
  assert.match(output(result), /apps\/web\/public\/audio/);
  assert.equal(existsSync(path.join(repoRoot, 'content', 'audio', '17-1.mp3')), false);
});
