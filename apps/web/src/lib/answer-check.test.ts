import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkSentenceBuild,
  checkTypedFill,
  normalizeAnswer,
  normalizePinyin,
} from './answer-check.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const lessonPath = path.resolve(
  here,
  '../generated/lessons/17-他在做什么呢.json',
);
const lesson = JSON.parse(readFileSync(lessonPath, 'utf8'));
const sentenceExercise = lesson.exercises.find(
  (exercise: { id: string }) => exercise.id === 'ex-17-3',
);
const typedExercise = lesson.exercises.find(
  (exercise: { id: string }) => exercise.id === 'ex-17-4',
);

function sentenceSelection(
  item: { tokens?: string[] },
  variant: string,
): string[] {
  const tokens = item.tokens ?? [];
  const target = normalizeAnswer(variant);
  const used = new Array(tokens.length).fill(false);
  const path: string[] = [];

  function dfs(position: number): string[] | null {
    if (position === target.length) {
      return path.length === tokens.length ? [...path] : null;
    }
    for (let index = 0; index < tokens.length; index += 1) {
      if (used[index]) continue;
      const token = tokens[index] ?? '';
      const normalized = normalizeAnswer(token);
      if (normalized.length === 0) continue;
      if (!target.startsWith(normalized, position)) continue;
      used[index] = true;
      path.push(token);
      const found = dfs(position + normalized.length);
      if (found) return found;
      path.pop();
      used[index] = false;
    }
    return null;
  }

  return dfs(0) ?? [variant];
}

test('normalizeAnswer ignores surrounding whitespace, terminal punctuation, full-width ASCII and repeated spaces', () => {
  assert.equal(
    normalizeAnswer('  林老师教我们阅读和听力。  '),
    '林老师教我们阅读和听力',
  );
  assert.equal(normalizeAnswer('林老师教我们阅读和听力！'), '林老师教我们阅读和听力');
  assert.equal(
    normalizeAnswer('林老师教我们阅读和听力?!'),
    '林老师教我们阅读和听力',
  );
  assert.equal(normalizeAnswer('　ＡＢＣ１２３！ '), 'ABC123');
  assert.equal(normalizeAnswer('我  在  图书馆。'), '我 在 图书馆');
});

test('normalizePinyin folds tone marks, numeric tones, case and ü/v', () => {
  assert.equal(normalizePinyin('nǐ hǎo'), 'nihao');
  assert.equal(normalizePinyin('ni3 hao3'), 'nihao');
  assert.equal(normalizePinyin('Nǐ Hǎo!'), 'nihao');
  assert.equal(normalizePinyin('lǜ'), 'lv');
  assert.equal(normalizePinyin('lv4'), 'lv');
  assert.equal(normalizePinyin('lü4'), 'lv');
  assert.equal(normalizePinyin('nǚ'), normalizePinyin('nv3'));
  assert.equal(normalizePinyin('nü3'), 'nv');
});

test('lesson 17 ex-17-3 accepts every canonical answer and accepted variant', () => {
  assert.equal(sentenceExercise.items.length, 6);
  for (const item of sentenceExercise.items) {
    assert.ok(item.accepted.length > 0, `${item.id} must list accepted forms`);
    for (const variant of [item.answer, ...item.accepted]) {
      const result = checkSentenceBuild(item, sentenceSelection(item, variant));
      assert.equal(
        result.correct,
        true,
        `${item.id} should accept ${variant}`,
      );
    }
  }
});

test('sentence-build rejects wrong order and distinguishes missing/extra tokens', () => {
  const item = sentenceExercise.items[0];
  const wrongOrder = checkSentenceBuild(item, [
    '林老师',
    '我们',
    '教',
    '阅读',
    '和',
    '听力',
  ]);
  assert.equal(wrongOrder.correct, false);
  assert.equal(wrongOrder.expected, item.answer);
  assert.match(wrongOrder.note ?? '', /wrong-order/);
  assert.match(wrongOrder.note ?? '', /misplaced/);

  const missing = checkSentenceBuild(item, ['林老师', '教', '我们', '阅读', '和']);
  assert.equal(missing.correct, false);
  assert.match(missing.note ?? '', /missing-tokens/);
  assert.doesNotMatch(missing.note ?? '', /extra-tokens/);

  const extra = checkSentenceBuild(item, [
    '林老师',
    '教',
    '我们',
    '阅读',
    '和',
    '听力',
    '书',
  ]);
  assert.equal(extra.correct, false);
  assert.match(extra.note ?? '', /extra-tokens/);
  assert.doesNotMatch(extra.note ?? '', /missing-tokens/);
});

test('lesson 17 ex-17-4 accepts every canonical answer and accepted variant', () => {
  assert.equal(typedExercise.items.length, 6);
  for (const item of typedExercise.items) {
    for (const variant of [item.answer, ...item.accepted]) {
      const result = checkTypedFill(item, variant);
      assert.equal(
        result.correct,
        true,
        `${item.id} should accept ${variant}`,
      );
      assert.equal(
        checkTypedFill(item, `  ${variant}。  `).correct,
        true,
        `${item.id} should accept spaced/punctuated ${variant}`,
      );
    }
  }
});

test('typed-fill accepts pinyin with or without tone marks', () => {
  const item = typedExercise.items[0];
  assert.equal(checkTypedFill(item, 'fuxi shengci').correct, true);
  assert.equal(checkTypedFill(item, 'fùxí shēngcí').correct, true);
  assert.equal(checkTypedFill(item, 'fu4 xi2 sheng1 ci2').correct, true);
  assert.equal(checkTypedFill(item, 'fuxishengci').correct, true);
  assert.equal(checkTypedFill(item, 'fuxi kewen').correct, true);
  assert.equal(checkTypedFill(typedExercise.items[1], 'yuxi kewen').correct, true);
  assert.equal(checkTypedFill(item, 'fuxi lishi').correct, false);

  const canonicalPinyin: Record<string, string> = {
    'ex-17-4-item-1': 'fuxi shengci',
    'ex-17-4-item-2': 'yuxi shengci',
    'ex-17-4-item-3': 'kan shu',
    'ex-17-4-item-4': 'jiao women yufa',
    'ex-17-4-item-5': 'ting yinyue',
    'ex-17-4-item-6': 'zuo che',
  };
  for (const typedItem of typedExercise.items) {
    const pinyin = canonicalPinyin[typedItem.id];
    assert.ok(pinyin, `missing pinyin expectation for ${typedItem.id}`);
    assert.equal(
      checkTypedFill(typedItem, pinyin).correct,
      true,
      `${typedItem.id} should accept pinyin ${pinyin}`,
    );
  }
});

test('malformed items throw instead of returning a silent false', () => {
  const emptyAnswer = { answer: '', accepted: ['x'], tokens: ['x'] };
  assert.throws(() => checkSentenceBuild(emptyAnswer, ['x']), /answer/);
  assert.throws(() => checkTypedFill(emptyAnswer, 'x'), /answer/);

  const noAccepted = { answer: 'x', accepted: [], tokens: ['x'] };
  assert.throws(() => checkSentenceBuild(noAccepted, ['x']), /accepted/);
  assert.throws(() => checkTypedFill(noAccepted, 'x'), /accepted/);

  const missingAccepted = { answer: 'x', tokens: ['x'] } as unknown as {
    answer: string;
    accepted: string[];
    tokens: string[];
  };
  assert.throws(() => checkSentenceBuild(missingAccepted, ['x']), /accepted/);
  assert.throws(() => checkTypedFill(missingAccepted, 'x'), /accepted/);
});
