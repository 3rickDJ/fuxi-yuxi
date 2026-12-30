import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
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
const converterCli = path.join(scriptsDir, 'md-to-lesson-json.mjs');
const validatorCli = path.join(scriptsDir, 'validate-lessons.mjs');
const lessonMd = path.join(repoRoot, 'content', 'lessons', '17-他在做什么呢.md');
const lesson17Json = path.join(repoRoot, 'content', 'lessons', '17-他在做什么呢.json');
const lesson18Md = path.join(repoRoot, 'content', 'lessons', '18-我去超市买东西.md');
const lesson18Json = path.join(repoRoot, 'content', 'lessons', '18-我去超市买东西.json');
const manifestPath = path.join(repoRoot, 'content', 'audio', 'manifest.json');
const malformedFixture = path.join(scriptsDir, '__fixtures__', 'malformed-lesson.md');

function output(result) {
  return (result.stdout ?? '') + (result.stderr ?? '');
}

function scratch(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'fuxi-md2json-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function runCli(args) {
  return spawnSync(process.execPath, [converterCli, ...args], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

function convertRealLesson(t, md = lessonMd, outName = '17.json') {
  const dir = scratch(t);
  const out = path.join(dir, outName);
  const result = runCli([md, '--out', out]);
  assert.equal(result.status, 0, output(result));
  return { out, json: JSON.parse(readFileSync(out, 'utf8')) };
}

function validateJson(t, json, fileName) {
  const dir = scratch(t);
  const file = path.join(dir, fileName);
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
  return spawnSync(process.execPath, [validatorCli, '--file', file], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

test('converts the real lesson-17 markdown into a validator-clean lesson JSON', (t) => {
  const dir = scratch(t);
  const out = path.join(dir, '17.json');
  const result = runCli([lessonMd, '--out', out]);
  assert.equal(result.status, 0, output(result));
  assert.ok(existsSync(out), 'expected the converted JSON file to exist');

  const validation = spawnSync(process.execPath, [validatorCli, '--file', out], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
  assert.equal(validation.status, 0, output(validation));
  assert.match(output(validation), /valid \(0 errors\)/);
});

test('vocab item count equals the data rows in the 生词 table', (t) => {
  const { json } = convertRealLesson(t);
  const md = readFileSync(lessonMd, 'utf8');
  const start = md.indexOf('## 生词 New words');
  const end = md.indexOf('\n## ', start + 1);
  const section = md.slice(start, end);
  const tableRows = section
    .split('\n')
    .filter((line) => /^\|/.test(line.trim()))
    .map((line) => line.trim().slice(1, -1).split('|').map((cell) => cell.trim()));
  const dataRows = tableRows.slice(2);
  assert.equal(dataRows.length, 26);
  assert.equal(json.vocab.length, dataRows.length);
});

test('every exercise item has a non-empty answer and accepted list', (t) => {
  const { json } = convertRealLesson(t);
  assert.equal(json.exercises.length, 9);
  for (const exercise of json.exercises) {
    assert.ok(exercise.items.length > 0, `${exercise.id} has no items`);
    for (const item of exercise.items) {
      assert.equal(typeof item.answer, 'string', `${item.id} answer type`);
      assert.ok(item.answer.trim().length > 0, `${item.id} has an empty answer`);
      assert.ok(Array.isArray(item.accepted), `${item.id} accepted must be an array`);
      assert.ok(item.accepted.length > 0, `${item.id} has an empty accepted list`);
      for (const accepted of item.accepted) {
        assert.equal(typeof accepted, 'string', `${item.id} accepted entry type`);
        assert.ok(accepted.trim().length > 0, `${item.id} has an empty accepted entry`);
      }
    }
  }
});

test('the 组句 item with the printed list missing 在 explains the erratum', (t) => {
  const { json } = convertRealLesson(t);
  const exercise = json.exercises.find((entry) => entry.type === 'sentence-build');
  assert.ok(exercise, 'expected a sentence-build exercise');
  const item = exercise.items.find((entry) => entry.tokens?.includes('图书馆'));
  assert.ok(item, 'expected the 图书馆 sentence-build item');
  assert.ok(!item.tokens.includes('在'), 'printed tokens must stay as printed (without 在)');
  assert.ok(item.explanation, 'expected an explanation');
  assert.match(item.explanation, /在/);
  assert.ok(
    item.explanation.includes('我在图书馆借一本中文书'),
    `expected the corrected sentence in explanation, got:\n${item.explanation}`,
  );
});

test('audio[] keeps the four 17-* manifest ids and the markdown section mapping', (t) => {
  const { json } = convertRealLesson(t);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const driveIdByFile = new Map(manifest.files.map((entry) => [entry.file, entry.driveId]));

  assert.equal(json.audio.length, 4);
  const expectedSections = {
    '17-1.mp3': ['text-1'],
    '17-2.mp3': ['text-2'],
    '17-3.mp3': ['vocab'],
    '17-4.mp3': ['exercise-1'],
  };
  for (const [file, sections] of Object.entries(expectedSections)) {
    const entry = json.audio.find((candidate) => candidate.file === file);
    assert.ok(entry, `missing audio entry for ${file}`);
    assert.equal(entry.driveId, driveIdByFile.get(file));
    assert.deepEqual(entry.sections, sections);
  }
});

test('marks unverified exercise items as unverified and keeps verified ones verified', (t) => {
  const { json } = convertRealLesson(t);
  const ex1 = json.exercises.find((entry) => entry.id === 'ex-17-1');
  assert.equal(ex1.items[0].spotCheck, 'unverified');
  assert.equal(ex1.items[1].spotCheck, 'unverified');
  const ex3 = json.exercises.find((entry) => entry.id === 'ex-17-3');
  const item5 = ex3.items.find((entry) => entry.tokens?.includes('图书馆'));
  assert.equal(item5.spotCheck, 'verified');
  const ex5 = json.exercises.find((entry) => entry.id === 'ex-17-5');
  assert.equal(ex5.items[0].spotCheck, 'unverified');
  assert.equal(ex5.items[1].spotCheck, 'verified');
});

test('fails loudly on the malformed markdown fixture naming the section and line', (t) => {
  const dir = scratch(t);
  const out = path.join(dir, 'malformed.json');
  const result = runCli([malformedFixture, '--out', out]);
  assert.notEqual(result.status, 0, output(result));
  const text = output(result);
  assert.match(text, /line 331/);
  assert.match(text, /3 组句 Make sentences/);
  assert.ok(!existsSync(out), 'should not write output when parsing fails');
});

test('re-converting lesson 17 produces a JSON byte-identical to the committed file', (t) => {
  const { out } = convertRealLesson(t);
  assert.equal(
    readFileSync(out, 'utf8'),
    readFileSync(lesson17Json, 'utf8'),
  );
});

test('converts the real lesson-18 markdown into a validator-clean JSON byte-identical to the committed file', (t) => {
  const { out } = convertRealLesson(t, lesson18Md, '18.json');
  const validation = spawnSync(process.execPath, [validatorCli, '--file', out], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
  assert.equal(validation.status, 0, output(validation));
  assert.match(output(validation), /valid \(0 errors\)/);
  assert.equal(
    readFileSync(out, 'utf8'),
    readFileSync(lesson18Json, 'utf8'),
  );
});

test('every sentence and exercise item carries a sourcePage derived from its section', (t) => {
  for (const [md, outName, expectedSentencePage] of [
    [lessonMd, '17.json', 20],
    [lesson18Md, '18.json', 32],
  ]) {
    const { json } = convertRealLesson(t, md, outName);
    const reading = json.sections.find((section) => section.id === 'reading');
    assert.equal(reading?.sourcePages?.book?.[0], expectedSentencePage);
    assert.ok(json.sentences.length > 0, `${outName} has no sentences`);
    for (const sentence of json.sentences) {
      assert.equal(sentence.sourcePage, expectedSentencePage, `${sentence.id} sourcePage`);
    }
    for (const exercise of json.exercises) {
      assert.ok(exercise.items.length > 0, `${exercise.id} has no items`);
      for (const item of exercise.items) {
        assert.equal(item.sourcePage, exercise.sourcePage, `${item.id} sourcePage`);
      }
    }
  }
});

test('fails loudly when a sentence or exercise item page cannot be derived', (t) => {
  const dir = scratch(t);

  const noReadingPages = path.join(dir, '17-no-reading-page.md');
  let md = readFileSync(lessonMd, 'utf8');
  md = md.replace(/语音 20[–-]21 \/ 38[–-]39\s*·\s*/, '');
  writeFileSync(noReadingPages, md);
  const noReadingOut = path.join(dir, '17-no-reading-page.json');
  const noReadingResult = runCli([noReadingPages, '--out', noReadingOut]);
  assert.notEqual(noReadingResult.status, 0, output(noReadingResult));
  assert.match(output(noReadingResult), /cannot determine sourcePage/);
  assert.ok(!existsSync(noReadingOut), 'should not write output when a page is unknown');

  const noExercisePage = path.join(dir, '17-no-exercise-page.md');
  md = readFileSync(lessonMd, 'utf8').replace(
    '### 3 组句 Make sentences (book p.23)',
    '### 3 组句 Make sentences',
  );
  writeFileSync(noExercisePage, md);
  const noExerciseOut = path.join(dir, '17-no-exercise-page.json');
  const noExerciseResult = runCli([noExercisePage, '--out', noExerciseOut]);
  assert.notEqual(noExerciseResult.status, 0, output(noExerciseResult));
  assert.match(output(noExerciseResult), /has no book page for item sourcePage/);
  assert.ok(!existsSync(noExerciseOut), 'should not write output when a page is unknown');
});

test('validator requires sourcePage on sentences, exercise items and tokens', (t) => {
  const { json } = convertRealLesson(t);

  const missingSentence = structuredClone(json);
  delete missingSentence.sentences[0].sourcePage;
  const sentenceResult = validateJson(t, missingSentence, 'missing-sentence-page.json');
  assert.equal(sentenceResult.status, 1, output(sentenceResult));
  assert.match(output(sentenceResult), /sentences\[0\]\.sourcePage/);

  const missingItem = structuredClone(json);
  delete missingItem.exercises[0].items[0].sourcePage;
  const itemResult = validateJson(t, missingItem, 'missing-item-page.json');
  assert.equal(itemResult.status, 1, output(itemResult));
  assert.match(output(itemResult), /exercises\[0\]\.items\[0\]\.sourcePage/);

  const withToken = structuredClone(json);
  withToken.sentences[0].tokens = [{
    surface: '他',
    sourcePage: withToken.sentences[0].sourcePage,
  }];
  const tokenOk = validateJson(t, withToken, 'token-with-page.json');
  assert.equal(tokenOk.status, 0, output(tokenOk));

  delete withToken.sentences[0].tokens[0].sourcePage;
  const tokenBad = validateJson(t, withToken, 'token-missing-page.json');
  assert.equal(tokenBad.status, 1, output(tokenBad));
  assert.match(output(tokenBad), /sentences\[0\]\.tokens\[0\]\.sourcePage/);
});

test('uses an explicit case-insensitive Title pinyin metadata row when present', (t) => {
  const dir = scratch(t);
  const copy = path.join(dir, '17-title-pinyin.md');
  let md = readFileSync(lessonMd, 'utf8');
  md = md.replace(/^# 第十七课 .+$/m, '# 第十七课 我去超市买东西');
  md = md.replace(
    '| Lesson number | 17 |',
    '| Lesson number | 17 |\n| title Pinyin | Wǒ qù chāoshì mǎi dōngxi |',
  );
  writeFileSync(copy, md);
  const out = path.join(dir, '17-title-pinyin.json');
  const result = runCli([copy, '--out', out]);
  assert.equal(result.status, 0, output(result));
  const json = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(json.pinyin, 'Dì shíqī kè Wǒ qù chāoshì mǎi dōngxi');
});

test('exercise heading keeps single-letter A/B in the Chinese part and splits at the English word', (t) => {
  const dir = scratch(t);
  const copy = path.join(dir, '17-ab-heading.md');
  let md = readFileSync(lessonMd, 'utf8');
  md = md.replace(
    '### 6 根据实际情况回答问题 Answer the questions according to the actual situations (book p.25)',
    '### 6 将A和B两部分连成一个句子 Match A and B to make up a sentence (book p.25)',
  );
  writeFileSync(copy, md);
  const out = path.join(dir, '17-ab-heading.json');
  const result = runCli([copy, '--out', out]);
  assert.equal(result.status, 0, output(result));
  const json = JSON.parse(readFileSync(out, 'utf8'));
  const exercise = json.exercises.find((entry) => entry.id === 'ex-17-6');
  assert.ok(exercise, 'expected ex-17-6');
  assert.deepEqual(exercise.instruction, {
    zh: '将A和B两部分连成一个句子',
    en: 'Match A and B to make up a sentence',
  });
});

test('fails loudly with the line number when an exercise heading still cannot be split', (t) => {
  const dir = scratch(t);
  const copy = path.join(dir, '17-bad-heading.md');
  let md = readFileSync(lessonMd, 'utf8');
  md = md.replace(
    '### 6 根据实际情况回答问题 Answer the questions according to the actual situations (book p.25)',
    '### 6 将A和B两部分连成一个句子',
  );
  writeFileSync(copy, md);
  const lineNo = md.split('\n').findIndex((line) => line.startsWith('### 6 将A和B')) + 1;
  const out = path.join(dir, '17-bad-heading.json');
  const result = runCli([copy, '--out', out]);
  assert.notEqual(result.status, 0, output(result));
  assert.match(output(result), new RegExp(`line ${lineNo}`));
  assert.match(output(result), /unparseable exercise title/);
  assert.ok(!existsSync(out), 'should not write output when parsing fails');
});

test('--stdout prints the converted JSON without writing a sibling file', (t) => {
  const dir = scratch(t);
  const copy = path.join(dir, '17-copy.md');
  writeFileSync(copy, readFileSync(lessonMd, 'utf8'));
  const result = runCli([copy, '--stdout']);
  assert.equal(result.status, 0, output(result));
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.id, 'lesson-17');
  assert.ok(!existsSync(path.join(dir, '17-copy.json')));
});
