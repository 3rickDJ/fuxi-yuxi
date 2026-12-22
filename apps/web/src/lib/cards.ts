export type CardType =
  | 'vocab-recognition'
  | 'vocab-recall'
  | 'vocab-audio'
  | 'sentence-build'
  | 'typed-fill';

export interface LessonInstruction {
  zh: string;
  en: string;
}

export interface LessonVocabItem {
  id: string;
  hanzi: string;
  pinyin?: string;
  pos?: string;
  english: string;
  spanish?: string;
  gloss?: string;
  audioRef: string | null;
}

export interface LessonExerciseItem {
  id: string;
  prompt: string;
  tokens?: string[];
  answer: string;
  accepted: string[];
  answerPinyin?: string;
  answerSpanish?: string;
  explanation?: string;
}

export interface LessonExercise {
  id: string;
  type: string;
  instruction?: LessonInstruction;
  items: LessonExerciseItem[];
}

export interface LessonInput {
  id: string;
  cardRules: { version: number };
  vocab: LessonVocabItem[];
  exercises: LessonExercise[];
}

export interface CardPrompt {
  text?: string;
  audioRef?: string | null;
  instruction?: LessonInstruction;
  tokens?: string[];
}

export interface CardAnswer {
  text: string;
  accepted: string[];
}

export interface CardHelp {
  pinyin?: string;
  pos?: string;
  spanish?: string;
  gloss?: string;
  answerPinyin?: string;
  answerSpanish?: string;
  explanation?: string;
}

export interface Card {
  id: string;
  lessonId: string;
  type: CardType;
  prompt: CardPrompt;
  answer: CardAnswer;
  help: CardHelp;
}

function cardId(lessonId: string, sourceId: string, type: CardType): string {
  return `${lessonId}:${sourceId}:${type}`;
}

function vocabHelp(vocab: LessonVocabItem): CardHelp {
  const help: CardHelp = {};
  if (vocab.pinyin !== undefined) help.pinyin = vocab.pinyin;
  if (vocab.pos !== undefined) help.pos = vocab.pos;
  if (vocab.spanish !== undefined) help.spanish = vocab.spanish;
  if (vocab.gloss !== undefined) help.gloss = vocab.gloss;
  return help;
}

function uniqueAccepted(answer: string, accepted: string[]): string[] {
  const values: string[] = [];
  for (const value of [answer, ...accepted]) {
    if (!values.includes(value)) values.push(value);
  }
  return values;
}

export function generateCards(lesson: LessonInput): Card[] {
  const cards: Card[] = [];

  for (const vocab of lesson.vocab) {
    const meaning = vocab.english;
    const help = vocabHelp(vocab);
    const recognitionId = cardId(lesson.id, vocab.id, 'vocab-recognition');
    const recallId = cardId(lesson.id, vocab.id, 'vocab-recall');

    cards.push({
      id: recognitionId,
      lessonId: lesson.id,
      type: 'vocab-recognition',
      prompt: { text: vocab.hanzi },
      answer: { text: meaning, accepted: [meaning] },
      help,
    });

    cards.push({
      id: recallId,
      lessonId: lesson.id,
      type: 'vocab-recall',
      prompt: { text: meaning },
      answer: { text: vocab.hanzi, accepted: [vocab.hanzi] },
      help,
    });

    if (vocab.audioRef !== null) {
      cards.push({
        id: cardId(lesson.id, vocab.id, 'vocab-audio'),
        lessonId: lesson.id,
        type: 'vocab-audio',
        prompt: { audioRef: vocab.audioRef },
        answer: { text: meaning, accepted: [meaning] },
        help,
      });
    }
  }

  for (const exercise of lesson.exercises) {
    if (exercise.type !== 'sentence-build' && exercise.type !== 'typed-fill') {
      continue;
    }

    for (const item of exercise.items) {
      const prompt: CardPrompt = { text: item.prompt };
      if (exercise.instruction !== undefined) {
        prompt.instruction = {
          zh: exercise.instruction.zh,
          en: exercise.instruction.en,
        };
      }
      if (exercise.type === 'sentence-build' && item.tokens !== undefined) {
        prompt.tokens = [...item.tokens];
      }

      const help: CardHelp = {};
      if (item.answerPinyin !== undefined) help.answerPinyin = item.answerPinyin;
      if (item.answerSpanish !== undefined) {
        help.answerSpanish = item.answerSpanish;
      }
      if (item.explanation !== undefined) help.explanation = item.explanation;

      cards.push({
        id: cardId(lesson.id, item.id, exercise.type),
        lessonId: lesson.id,
        type: exercise.type,
        prompt,
        answer: {
          text: item.answer,
          accepted: uniqueAccepted(item.answer, item.accepted),
        },
        help,
      });
    }
  }

  return cards;
}
