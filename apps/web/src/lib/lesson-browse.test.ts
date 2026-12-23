import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLanguagePointHelp,
  buildVocabHelp,
  lessonPath,
} from './lesson-browse.ts';

test('lesson paths are rooted browse routes', () => {
  assert.equal(lessonPath('lesson-17'), '/lessons/lesson-17/');
});

test('vocab help follows the selected help language and omits empty fields', () => {
  const vocab = {
    id: 'v',
    hanzi: '书',
    pinyin: 'shū',
    pos: '名 n.',
    english: '/book/',
    spanish: 'libro',
  };

  assert.deepEqual(buildVocabHelp(vocab, 'es'), [
    { label: '拼音', value: 'shū' },
    { label: '词性', value: '名 n.' },
    { label: '西语', value: 'libro' },
  ]);
  assert.deepEqual(buildVocabHelp(vocab, 'en'), [
    { label: '拼音', value: 'shū' },
    { label: '词性', value: '名 n.' },
    { label: '英语', value: '/book/' },
  ]);
  assert.deepEqual(
    buildVocabHelp({ id: 'v2', hanzi: '甲', english: '/first/' }, 'es'),
    [{ label: '西语', value: '/first/' }],
  );
});

test('language point help hides its explanation until requested', () => {
  assert.deepEqual(
    buildLanguagePointHelp({ id: 'p', title: '语法', explanation: 'explicación' }),
    [{ label: '说明', value: 'explicación' }],
  );
  assert.deepEqual(buildLanguagePointHelp({ id: 'p2', title: '语法' }), []);
});
