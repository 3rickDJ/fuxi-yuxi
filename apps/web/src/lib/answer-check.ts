export interface CheckableExerciseItem {
  answer: string;
  accepted: string[];
  tokens?: string[];
  answerPinyin?: string;
}

export interface CheckResult {
  correct: boolean;
  expected?: string;
  note?: string;
}

const FULL_WIDTH_START = 0xff01;
const FULL_WIDTH_END = 0xff5e;
const FULL_WIDTH_OFFSET = 0xfee0;
const IDEOGRAPHIC_SPACE = 0x3000;

function toHalfWidth(text: string): string {
  let result = '';
  for (const character of text) {
    const codePoint = character.codePointAt(0);
    if (codePoint === undefined) continue;
    if (codePoint >= FULL_WIDTH_START && codePoint <= FULL_WIDTH_END) {
      result += String.fromCodePoint(codePoint - FULL_WIDTH_OFFSET);
    } else if (codePoint === IDEOGRAPHIC_SPACE) {
      result += ' ';
    } else {
      result += character;
    }
  }
  return result;
}

export function normalizeAnswer(text: string): string {
  if (typeof text !== 'string') {
    throw new Error('answer text must be a string');
  }
  let value = toHalfWidth(text).trim();
  value = value.replace(/[。！？.!?]+$/u, '').trim();
  value = value.replace(/\s+/gu, ' ');
  return value;
}

export function normalizePinyin(text: string): string {
  let value = normalizeAnswer(text).toLowerCase();
  value = value.replace(/[üǖǘǚǜ]/gu, 'v');
  value = value.replace(/u:/gu, 'v');
  value = value.normalize('NFD').replace(/\p{M}+/gu, '');
  value = value.replace(/[0-5]/gu, '');
  value = value.replace(/\s+/gu, '');
  value = value.replace(/['’]/gu, '');
  return value;
}

// Tone-less pinyin readings for the hanzi used by Lesson 17 typed-fill answers.
// Polyphonic characters use the reading required by those answers (乐 = yuè,
// 教 = jiāo).
const HANZI_PINYIN: Record<string, string> = {
  乐: 'yue',
  习: 'xi',
  书: 'shu',
  他: 'ta',
  们: 'men',
  出: 'chu',
  力: 'li',
  口: 'kou',
  听: 'ting',
  坐: 'zuo',
  复: 'fu',
  字: 'zi',
  广: 'guang',
  录: 'lu',
  影: 'ying',
  我: 'wo',
  播: 'bo',
  教: 'jiao',
  文: 'wen',
  新: 'xin',
  机: 'ji',
  汉: 'han',
  法: 'fa',
  火: 'huo',
  照: 'zhao',
  片: 'pian',
  生: 'sheng',
  电: 'dian',
  看: 'kan',
  租: 'zu',
  视: 'shi',
  词: 'ci',
  语: 'yu',
  课: 'ke',
  车: 'che',
  音: 'yin',
  预: 'yu',
  飞: 'fei',
};

function requireNonEmptyString(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${name} must be a non-empty string`);
  }
  return value;
}

function validateItem(item: CheckableExerciseItem): {
  answer: string;
  accepted: string[];
} {
  if (typeof item !== 'object' || item === null) {
    throw new Error('exercise item must be an object');
  }
  const answer = requireNonEmptyString(item.answer, 'item.answer');
  if (!Array.isArray(item.accepted) || item.accepted.length === 0) {
    throw new Error('item.accepted must contain at least one entry');
  }
  const accepted = item.accepted.map((entry, index) =>
    requireNonEmptyString(entry, `item.accepted[${index}]`),
  );
  return { answer, accepted };
}

function pinyinOfHanzi(text: string): string | null {
  const value = normalizeAnswer(text);
  const syllables: string[] = [];
  for (const character of value) {
    if (/\s/u.test(character)) continue;
    const reading = HANZI_PINYIN[character];
    if (!reading) return null;
    syllables.push(reading);
  }
  if (syllables.length === 0) return null;
  return normalizePinyin(syllables.join(''));
}

function difference(source: string[], target: string[]): string[] {
  const counts = new Map<string, number>();
  for (const token of target) {
    const normalized = normalizeAnswer(token);
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  const missing: string[] = [];
  for (const token of source) {
    const normalized = normalizeAnswer(token);
    const available = counts.get(normalized) ?? 0;
    if (available > 0) {
      counts.set(normalized, available - 1);
    } else {
      missing.push(token);
    }
  }
  return missing;
}

function findTokenOrder(tokens: string[], target: string): string[] | null {
  const normalizedTokens = tokens.map((token) => normalizeAnswer(token));
  const used = new Array(tokens.length).fill(false);
  const path: string[] = [];

  function dfs(position: number): string[] | null {
    if (position === target.length) {
      return path.length === tokens.length ? [...path] : null;
    }
    for (let index = 0; index < tokens.length; index += 1) {
      if (used[index]) continue;
      const token = normalizedTokens[index] ?? '';
      if (token.length === 0) continue;
      if (!target.startsWith(token, position)) continue;
      used[index] = true;
      path.push(tokens[index] ?? '');
      const found = dfs(position + token.length);
      if (found) return found;
      path.pop();
      used[index] = false;
    }
    return null;
  }

  return dfs(0);
}

function misplacedTokens(
  tokens: string[],
  selection: string[],
  acceptedForms: string[],
): string[] {
  if (selection.length !== tokens.length) return [];
  let expectedOrder: string[] | null = null;
  for (const form of acceptedForms) {
    expectedOrder = findTokenOrder(tokens, form);
    if (expectedOrder) break;
  }
  if (!expectedOrder) return [];
  const misplaced: string[] = [];
  for (let index = 0; index < selection.length; index += 1) {
    const selected = normalizeAnswer(selection[index] ?? '');
    const expected = normalizeAnswer(expectedOrder[index] ?? '');
    if (selected !== expected) {
      misplaced.push(selection[index] ?? '');
    }
  }
  return misplaced;
}

export function checkSentenceBuild(
  item: CheckableExerciseItem,
  selection: string[],
): CheckResult {
  const { answer, accepted } = validateItem(item);
  if (!Array.isArray(item.tokens) || item.tokens.length === 0) {
    throw new Error('sentence-build item.tokens must contain at least one token');
  }
  const tokens = item.tokens.map((token, index) =>
    requireNonEmptyString(token, `item.tokens[${index}]`),
  );
  if (!Array.isArray(selection)) {
    throw new Error('selection must be an array of tokens');
  }
  for (let index = 0; index < selection.length; index += 1) {
    if (typeof selection[index] !== 'string') {
      throw new Error(`selection[${index}] must be a string`);
    }
  }

  const acceptedForms = [answer, ...accepted].map((form) =>
    normalizeAnswer(form),
  );
  const joined = normalizeAnswer(selection.join(''));
  if (acceptedForms.includes(joined)) {
    return { correct: true };
  }

  const missing = difference(tokens, selection);
  const extra = difference(selection, tokens);
  if (missing.length > 0 || extra.length > 0) {
    const parts: string[] = [];
    if (missing.length > 0) {
      parts.push(`missing-tokens: ${missing.join(' ')}`);
    }
    if (extra.length > 0) {
      parts.push(`extra-tokens: ${extra.join(' ')}`);
    }
    return { correct: false, expected: answer, note: parts.join('; ') };
  }

  const misplaced = misplacedTokens(tokens, selection, acceptedForms);
  const note =
    misplaced.length > 0
      ? `wrong-order: misplaced ${misplaced.join(' ')}`
      : 'wrong-order';
  return { correct: false, expected: answer, note };
}

export function checkTypedFill(
  item: CheckableExerciseItem,
  input: string,
): CheckResult {
  const { answer, accepted } = validateItem(item);
  if (typeof input !== 'string') {
    throw new Error('answer input must be a string');
  }

  const normalizedInput = normalizeAnswer(input);
  if (normalizedInput.length === 0) {
    return { correct: false, expected: answer, note: 'empty-answer' };
  }

  const acceptedForms = [answer, ...accepted].map((form) =>
    normalizeAnswer(form),
  );
  if (acceptedForms.includes(normalizedInput)) {
    return { correct: true };
  }

  const pinyinInput = normalizePinyin(input);
  if (pinyinInput.length > 0) {
    const pinyinCandidates = new Set<string>();
    if (
      typeof item.answerPinyin === 'string' &&
      item.answerPinyin.trim().length > 0
    ) {
      pinyinCandidates.add(normalizePinyin(item.answerPinyin));
    }
    for (const form of [answer, ...accepted]) {
      const pinyin = pinyinOfHanzi(form);
      if (pinyin) pinyinCandidates.add(pinyin);
    }
    if (pinyinCandidates.has(pinyinInput)) {
      return { correct: true };
    }
  }

  return { correct: false, expected: answer };
}
