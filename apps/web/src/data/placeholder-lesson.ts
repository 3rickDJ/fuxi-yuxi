// T1 filler: this single placeholder lesson stands in for the real lessons until
// T3 generates and validates `content/lessons/*.json`. Replace it at that point;
// the shape follows docs/prd.md §10.1.
export interface LessonTitle {
  hanzi: string;
  pinyin: string;
  english: string;
}

export interface LessonSource {
  book: string;
  pdfPageRange: [number, number];
  bookPageRange: [number, number];
}

export interface LessonSection {
  kind: 'vocabulary' | 'text' | 'grammar' | 'exercises';
  itemIds: string[];
}

export interface VocabItem {
  id: string;
  hanzi: string;
  pinyin: string;
  english: string;
  spanish: string;
  gloss: string;
  partOfSpeech: string;
  audioRef: string | null;
  sourcePage: number;
  hskLevel: number | null;
}

export interface SentenceToken {
  surface: string;
  pinyin: string;
  gloss: string;
  vocabId: string | null;
}

export interface Sentence {
  id: string;
  sourcePage: number;
  text: string;
  audioRef: string | null;
  tokens: SentenceToken[];
}

export interface SentenceBuildExercise {
  id: string;
  kind: 'sentence-build';
  sourcePage: number;
  prompt: string;
  tokens: string[];
  expected: string[];
  acceptedAlternatives: string[];
  vocabIds: string[];
}

export interface Lesson {
  id: string;
  title: LessonTitle;
  source: LessonSource;
  sections: LessonSection[];
  vocab: VocabItem[];
  sentences: Sentence[];
  exercises: SentenceBuildExercise[];
  cardRules: { version: number };
}

export const placeholderLesson: Lesson = {
  id: 'lesson-placeholder',
  title: {
    hanzi: '第一课',
    pinyin: 'Dì yī kè',
    english: 'Lesson 1',
  },
  source: {
    book: '汉语教程 1下 (3rd ed.)',
    pdfPageRange: [1, 1],
    bookPageRange: [1, 1],
  },
  sections: [
    { kind: 'vocabulary', itemIds: ['vocab-placeholder-01'] },
    { kind: 'text', itemIds: ['sent-placeholder-01'] },
    { kind: 'exercises', itemIds: ['ex-placeholder-01'] },
  ],
  vocab: [
    {
      id: 'vocab-placeholder-01',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      english: 'hello',
      spanish: 'hola',
      gloss: 'hello; hi (greeting)',
      partOfSpeech: 'interjection',
      audioRef: null,
      sourcePage: 1,
      hskLevel: 1,
    },
  ],
  sentences: [
    {
      id: 'sent-placeholder-01',
      sourcePage: 1,
      text: '你好！',
      audioRef: null,
      tokens: [
        { surface: '你', pinyin: 'nǐ', gloss: 'you', vocabId: null },
        { surface: '好', pinyin: 'hǎo', gloss: 'good', vocabId: 'vocab-placeholder-01' },
      ],
    },
  ],
  exercises: [
    {
      id: 'ex-placeholder-01',
      kind: 'sentence-build',
      sourcePage: 1,
      prompt: '组句: arrange the words into a sentence',
      tokens: ['你', '好'],
      expected: ['你好！'],
      acceptedAlternatives: ['你好'],
      vocabIds: ['vocab-placeholder-01'],
    },
  ],
  cardRules: { version: 1 },
};
