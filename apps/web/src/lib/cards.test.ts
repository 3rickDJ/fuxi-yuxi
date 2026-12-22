import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateCards, type LessonInput } from './cards.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../../..');
const sourceLessonPath = path.join(repoRoot, 'content/lessons/17-他在做什么呢.json');
const generatedLessonPath = path.resolve(here, '../generated/lessons/17-他在做什么呢.json');

function loadLesson(filePath = generatedLessonPath): LessonInput {
  return JSON.parse(readFileSync(filePath, 'utf8')) as LessonInput;
}

test('generated lesson JSON is a byte-identical copy of the source lesson', () => {
  assert.deepEqual(
    readFileSync(generatedLessonPath),
    readFileSync(sourceLessonPath),
  );
});

test('lesson 17 generates the expected deterministic card breakdown', () => {
  const lesson = loadLesson();
  const cards = generateCards(lesson);
  const counts = new Map<string, number>();
  for (const card of cards) {
    counts.set(card.type, (counts.get(card.type) ?? 0) + 1);
  }

  assert.equal(lesson.vocab.length, 26);
  assert.equal(lesson.exercises.length, 9);
  assert.deepEqual(Object.fromEntries(counts), {
    'vocab-recognition': 26,
    'vocab-recall': 26,
    'vocab-audio': 26,
    'sentence-build': 6,
    'typed-fill': 6,
  });
  assert.equal(cards.length, 90);
});

test('card generation produces stable ids and byte-identical output across runs', () => {
  const first = generateCards(loadLesson());
  const second = generateCards(loadLesson());
  const lesson = loadLesson();

  assert.equal(JSON.stringify(first), JSON.stringify(second));
  const ids = first.map((card) => card.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids[0], 'lesson-17:vocab-17-01:vocab-recognition');
  for (const card of first) {
    assert.equal(card.id, `${lesson.id}:${card.id.split(':')[1]}:${card.type}`);
    assert.equal(card.lessonId, lesson.id);
  }
});

test('audio cards are generated only when audioRef exists', () => {
  const lesson = {
    id: 'lesson-mini',
    cardRules: { version: 1 },
    vocab: [
      {
        id: 'vocab-mini-01',
        hanzi: '甲',
        pinyin: 'jiǎ',
        pos: 'n.',
        english: 'first',
        spanish: 'primero',
        audioRef: null,
      },
      {
        id: 'vocab-mini-02',
        hanzi: '乙',
        pinyin: 'yǐ',
        pos: 'n.',
        english: 'second',
        spanish: 'segundo',
        audioRef: 'mini.mp3',
      },
    ],
    exercises: [],
  } as LessonInput;

  const cards = generateCards(lesson);
  const audioCards = cards.filter((card) => card.type === 'vocab-audio');
  assert.deepEqual(
    audioCards.map((card) => card.id),
    ['lesson-mini:vocab-mini-02:vocab-audio'],
  );
  assert.deepEqual(audioCards[0]?.prompt, { audioRef: 'mini.mp3' });
});

test('every help field is separated from the prompt side', () => {
  const lesson = loadLesson();
  const cards = generateCards(lesson);
  const helpKeys = new Set([
    'pinyin',
    'pos',
    'english',
    'spanish',
    'gloss',
    'answerPinyin',
    'answerSpanish',
    'explanation',
  ]);

  for (const card of cards) {
    for (const key of Object.keys(card.prompt)) {
      assert.equal(
        helpKeys.has(key),
        false,
        `${card.id} leaked help key ${key} into prompt`,
      );
    }
  }

  for (const vocab of lesson.vocab) {
    const recognition = cards.find(
      (card) => card.id === `${lesson.id}:${vocab.id}:vocab-recognition`,
    );
    const recall = cards.find(
      (card) => card.id === `${lesson.id}:${vocab.id}:vocab-recall`,
    );
    assert.ok(recognition);
    assert.ok(recall);

    assert.deepEqual(recognition.prompt, { text: vocab.hanzi });
    assert.equal(recognition.answer.text, vocab.english);
    assert.equal(recognition.help.pinyin, vocab.pinyin);
    assert.equal(recognition.help.pos, vocab.pos);
    assert.equal(recognition.help.spanish, vocab.spanish);

    assert.deepEqual(recall.prompt, { text: vocab.english });
    assert.equal(recall.answer.text, vocab.hanzi);
    assert.equal(recall.help.pinyin, vocab.pinyin);
    assert.equal(recall.help.spanish, vocab.spanish);

    const audio = cards.find(
      (card) => card.id === `${lesson.id}:${vocab.id}:vocab-audio`,
    );
    if (vocab.audioRef === null) {
      assert.equal(audio, undefined);
    } else {
      assert.ok(audio);
      assert.deepEqual(audio.prompt, { audioRef: vocab.audioRef });
      assert.equal(audio.answer.text, vocab.english);
    }
  }

  const sentenceExercise = lesson.exercises.find(
    (exercise) => exercise.type === 'sentence-build',
  );
  const sentenceItem = sentenceExercise?.items[0];
  assert.ok(sentenceExercise && sentenceItem);
  const sentenceCard = cards.find(
    (card) => card.id === `${lesson.id}:${sentenceItem.id}:sentence-build`,
  );
  assert.ok(sentenceCard);
  assert.equal(sentenceCard.prompt.text, sentenceItem.prompt);
  assert.deepEqual(sentenceCard.prompt.tokens, sentenceItem.tokens);
  assert.deepEqual(sentenceCard.prompt.instruction, sentenceExercise.instruction);
  assert.equal(sentenceCard.answer.text, sentenceItem.answer);
  assert.deepEqual(
    sentenceCard.answer.accepted,
    [...new Set([sentenceItem.answer, ...sentenceItem.accepted])],
  );
  assert.equal(sentenceCard.help.answerPinyin, sentenceItem.answerPinyin);
  assert.equal(sentenceCard.help.answerSpanish, sentenceItem.answerSpanish);
  assert.equal(sentenceCard.help.explanation, sentenceItem.explanation);

  const typedExercise = lesson.exercises.find(
    (exercise) => exercise.type === 'typed-fill',
  );
  const typedItem = typedExercise?.items[0];
  assert.ok(typedExercise && typedItem);
  const typedCard = cards.find(
    (card) => card.id === `${lesson.id}:${typedItem.id}:typed-fill`,
  );
  assert.ok(typedCard);
  assert.equal(typedCard.prompt.text, typedItem.prompt);
  assert.equal(typedCard.prompt.tokens, undefined);
  assert.equal(typedCard.answer.text, typedItem.answer);
  assert.equal(typedCard.help.explanation, typedItem.explanation);
});
