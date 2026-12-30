import { normalizeAnswer } from './answer-check.ts';
import { isChecklistItemDone, type ChecklistProgressDocument } from './checklist-progress.ts';
import type { HelpLanguage } from './help-settings.ts';
import { buildVocabHelp, type BrowseVocabItem } from './lesson-browse.ts';
import {
  DEFAULT_PINYIN_MODE,
  PINYIN_MODE_KEY,
  PINYIN_MODES,
  loadPinyinMode,
  parsePinyinMode,
  savePinyinMode,
  type PinyinMode,
} from './settings-extra.ts';

export const PINYIN_MODE_STORAGE_KEY = PINYIN_MODE_KEY;
export {
  DEFAULT_PINYIN_MODE,
  PINYIN_MODES,
  loadPinyinMode,
  parsePinyinMode,
  savePinyinMode,
  type PinyinMode,
};

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LessonViewTextItem {
  id: string;
  kind?: string;
  hanzi: string;
  pinyin?: string;
  spanish?: string;
  english?: string;
  speaker?: string;
  speakerPinyin?: string;
  audioRef?: string | null;
}

export interface LessonViewExample {
  hanzi: string;
  pinyin?: string;
  spanish?: string;
}

export interface LessonViewLanguagePoint {
  id: string;
  kind?: string;
  title: string;
  explanation?: string;
  examples?: LessonViewExample[];
}

export interface LessonViewExerciseItem {
  id: string;
  prompt?: string;
  tokens?: string[];
  answer?: string;
  accepted?: string[];
  answerPinyin?: string;
  answerSpanish?: string;
  explanation?: string;
  spotCheck?: boolean | string;
}

export interface LessonViewExercise {
  id: string;
  type: string;
  instruction?: { zh: string; en: string };
  items: LessonViewExerciseItem[];
}

export interface LessonViewAudio {
  file: string;
  sections?: string[];
}

export interface LessonViewLesson {
  id: string;
  number?: number;
  title: string;
  pinyin?: string;
  volume?: string;
  book?: string;
  vocab?: BrowseVocabItem[];
  languagePoints?: LessonViewLanguagePoint[];
  text?: LessonViewTextItem[];
  exercises?: LessonViewExercise[];
  audio?: LessonViewAudio[];
}

export function pinyinModeLabel(mode: PinyinMode): string {
  if (mode === 'all') return '全部';
  if (mode === 'difficult') return '难词';
  return '只标声调';
}

export function pinyinModeHint(mode: PinyinMode): string {
  if (mode === 'all') return '全部拼音已显示；点任意词语查看释义。';
  if (mode === 'difficult') return '只显示难词拼音；点任意词语查看释义。';
  return '只标声调（ˉ ˊ ˇ ˋ ˙）；点任意词语查看释义。';
}

export function pinyinRtText(
  mode: PinyinMode,
  full: string,
  tone: string,
): string {
  return mode === 'tones' ? tone : full;
}

const PINYIN_SYLLABLES = new Set(
  (
    'a o e ai ei ao ou an en ang eng er ' +
    'ba bo bai bei bao ban ben bang beng bi bie biao bian bin bing bu ' +
    'pa po pai pei pao pou pan pen pang peng pi pie piao pian pin ping pu ' +
    'ma mo me mai mei mao mou man men mang meng mi mie miao miu mian min ming mu ' +
    'fa fo fei fou fan fen fang feng fu ' +
    'da de dai dei dao dou dan den dang deng dong di die diao diu dian ding du duo dui duan dun ' +
    'ta te tai tao tou tan tang teng tong ti tie tiao tian ting tu tuo tui tuan tun ' +
    'na ne nai nei nao nou nan nen nang neng nong ni nie niao niu nian nin niang ning nu nuo nuan nun nv nve ' +
    'la le lai lei lao lou lan lang leng long li lia lie liao liu lian lin liang ling lu luo luan lun lv lve ' +
    'ga ge gai gei gao gou gan gen gang geng gong gu gua guo guai gui guan gun guang ' +
    'ka ke kai kei kao kou kan ken kang keng kong ku kua kuo kuai kui kuan kun kuang ' +
    'ha he hai hei hao hou han hen hang heng hong hu hua huo huai hui huan hun huang ' +
    'ji jia jie jiao jiu jian jin jiang jing jiong ju jue juan jun ' +
    'qi qia qie qiao qiu qian qin qiang qing qiong qu que quan qun ' +
    'xi xia xie xiao xiu xian xin xiang xing xiong xu xue xuan xun ' +
    'zha zhe zhi zhai zhei zhao zhou zhan zhen zhang zheng zhong zhu zhua zhuo zhuai zhui zhuan zhun zhuang ' +
    'cha che chi chai chao chou chan chen chang cheng chong chu chua chuo chuai chui chuan chun chuang ' +
    'sha she shi shai shei shao shou shan shen shang sheng shu shua shuo shuai shui shuan shun shuang ' +
    're ri rao rou ran ren rang reng rong ru rua ruo rui ruan run ' +
    'za ze zi zai zei zao zou zan zen zang zeng zong zu zuo zui zuan zun ' +
    'ca ce ci cai cao cou can cen cang ceng cong cu cuo cui cuan cun ' +
    'sa se si sai sao sou san sen sang seng song su suo sui suan sun ' +
    'ya yo ye yao you yan yin yang ying yong yi yu yue yuan yun ' +
    'wa wo wai wei wan wen wang weng wu'
  ).split(/\s+/u).filter(Boolean),
);

const TONE_GROUPS: ReadonlyArray<readonly [string, string]> = [
  ['ˉ', 'āĀēĒīĪōŌūŪǖǕ'],
  ['ˊ', 'áÁéÉíÍóÓúÚǘǗ'],
  ['ˇ', 'ǎǍěĚǐǏǒǑǔǓǚǙ'],
  ['ˋ', 'àÀèÈìÌòÒùÙǜǛ'],
];

function baseLetter(char: string): string {
  const decomposed = char.normalize('NFD');
  const hasDiaeresis = decomposed.includes('\u0308');
  const stripped = decomposed.replace(/\p{M}/gu, '').toLowerCase();
  if (hasDiaeresis && stripped === 'u') return 'v';
  return stripped;
}

function isPinyinLetter(char: string): boolean {
  return /[A-Za-z\u00C0-\u024F]/u.test(char) || /\p{M}/u.test(char);
}

function segmentPinyinRun(run: string): string[] {
  const chars = Array.from(run.normalize('NFC'));
  if (chars.length === 0) return [];

  const hasErhuaSuffix =
    chars.length > 1 && baseLetter(chars[chars.length - 1] ?? '') === 'r';
  const body = hasErhuaSuffix ? chars.slice(0, -1) : chars;
  const bases = body.map(baseLetter);

  const memo = new Map<number, number[] | null>();
  function solve(position: number): number[] | null {
    if (position === bases.length) return [];
    if (memo.has(position)) return memo.get(position) ?? null;

    let best: number[] | null = null;
    const maxLength = Math.min(6, bases.length - position);
    for (let length = maxLength; length >= 1; length -= 1) {
      const candidate = bases.slice(position, position + length).join('');
      if (!PINYIN_SYLLABLES.has(candidate)) continue;
      const rest = solve(position + length);
      if (!rest) continue;
      const path = [length, ...rest];
      if (!best || path.length < best.length) {
        best = path;
      }
    }
    memo.set(position, best);
    return best;
  }

  const lengths = solve(0);
  const syllables: string[] = [];
  if (lengths) {
    let cursor = 0;
    for (const length of lengths) {
      syllables.push(body.slice(cursor, cursor + length).join(''));
      cursor += length;
    }
  } else {
    syllables.push(...body);
  }

  if (hasErhuaSuffix && syllables.length > 0) {
    syllables[syllables.length - 1] = `${syllables[syllables.length - 1]}r`;
  }
  return syllables;
}

export function segmentPinyin(pinyin: string): string[] {
  const chars = Array.from(pinyin.normalize('NFC'));
  const runs: string[] = [];
  let current = '';
  for (const char of chars) {
    if (isPinyinLetter(char)) {
      current += char;
    } else if (current.length > 0) {
      runs.push(current);
      current = '';
    }
  }
  if (current.length > 0) runs.push(current);
  return runs.flatMap(segmentPinyinRun);
}

export function toneSymbolForSyllable(syllable: string): string {
  for (const char of syllable) {
    for (const [symbol, vowels] of TONE_GROUPS) {
      if (vowels.includes(char)) return symbol;
    }
  }
  return '˙';
}

export function toneSymbols(pinyin: string): string {
  return segmentPinyin(pinyin).map(toneSymbolForSyllable).join('');
}

export interface RubyCharUnit {
  type: 'char';
  hanzi: string;
  pinyin: string;
  tone: string;
  difficult: boolean;
  vocabId?: string;
}

export interface RubyPunctUnit {
  type: 'punct';
  text: string;
}

export type RubyUnit = RubyCharUnit | RubyPunctUnit;

interface CharSpan {
  type: 'char';
  hanzi: string;
  pinyin: string;
  tone: string;
  start: number;
  end: number;
}

interface PunctSpan {
  type: 'punct';
  text: string;
}

type Span = CharSpan | PunctSpan;

function isHan(char: string): boolean {
  return /\p{Script=Han}/u.test(char);
}

function assignVocabOwners(
  hanzi: string,
  vocab: readonly BrowseVocabItem[],
): Array<BrowseVocabItem | undefined> {
  const owners: Array<BrowseVocabItem | undefined> = new Array(
    Array.from(hanzi).length,
  ).fill(undefined);
  const candidates = vocab
    .filter((item) => item.hanzi.length > 0)
    .slice()
    .sort((a, b) => b.hanzi.length - a.hanzi.length);

  for (const item of candidates) {
    let from = 0;
    while (from <= hanzi.length) {
      const found = hanzi.indexOf(item.hanzi, from);
      if (found === -1) break;
      const start = Array.from(hanzi.slice(0, found)).length;
      const length = Array.from(item.hanzi).length;
      let free = true;
      for (let offset = 0; offset < length; offset += 1) {
        if (owners[start + offset]) {
          free = false;
          break;
        }
      }
      if (free) {
        for (let offset = 0; offset < length; offset += 1) {
          owners[start + offset] = item;
        }
      }
      from = found + item.hanzi.length;
    }
  }
  return owners;
}

export function buildRubyUnits(
  hanzi: string,
  pinyin: string,
  vocab: readonly BrowseVocabItem[] = [],
): RubyUnit[] {
  const chars = Array.from(hanzi);
  const syllables = segmentPinyin(pinyin);
  const spans: Span[] = [];
  let syllableIndex = 0;
  let index = 0;

  while (index < chars.length) {
    const char = chars[index] ?? '';
    if (!isHan(char)) {
      const previous = spans[spans.length - 1];
      if (previous?.type === 'punct') {
        previous.text += char;
      } else {
        spans.push({ type: 'punct', text: char });
      }
      index += 1;
      continue;
    }

    const syllable = syllables[syllableIndex] ?? '';
    const next = chars[index + 1];
    const erhua =
      next === '儿' &&
      syllable.length > 1 &&
      syllable.toLowerCase().endsWith('r');
    const text = erhua ? `${char}${next}` : char;
    spans.push({
      type: 'char',
      hanzi: text,
      pinyin: syllable,
      tone: syllable.length > 0 ? toneSymbolForSyllable(syllable) : '',
      start: index,
      end: index + (erhua ? 2 : 1),
    });
    syllableIndex += 1;
    index += erhua ? 2 : 1;
  }

  const owners = assignVocabOwners(hanzi, vocab);
  return spans.map((span) => {
    if (span.type === 'punct') return { type: 'punct', text: span.text };
    let owner: BrowseVocabItem | undefined;
    for (let pos = span.start; pos < span.end; pos += 1) {
      if (owners[pos]) {
        owner = owners[pos];
        break;
      }
    }
    const unit: RubyCharUnit = {
      type: 'char',
      hanzi: span.hanzi,
      pinyin: span.pinyin,
      tone: span.tone,
      difficult: Boolean(owner),
    };
    if (owner) unit.vocabId = owner.id;
    return unit;
  });
}

export interface PassageHelpLine {
  label: string;
  value: string;
}

export interface PassageHelp {
  hanzi: string;
  pinyin: string;
  lines: PassageHelpLine[];
}

export interface PassageHelpInput {
  tokenHanzi: string;
  tokenPinyin?: string;
  vocab?: BrowseVocabItem;
  item?: LessonViewTextItem;
  language: HelpLanguage;
}

export function buildPassageHelp(input: PassageHelpInput): PassageHelp {
  const { vocab, item, language } = input;
  if (vocab) {
    return {
      hanzi: vocab.hanzi,
      pinyin: vocab.pinyin ?? input.tokenPinyin ?? item?.pinyin ?? '',
      lines: buildVocabHelp(vocab, language).filter(
        (line) => line.label !== '拼音' && line.value.length > 0,
      ),
    };
  }

  const lines: PassageHelpLine[] = [];
  if (item?.spanish) {
    lines.push({ label: '西语', value: item.spanish });
  } else if (item?.english) {
    lines.push({ label: '英语', value: item.english });
  }

  return {
    hanzi: item?.hanzi ?? input.tokenHanzi,
    pinyin: item?.pinyin ?? input.tokenPinyin ?? '',
    lines,
  };
}

export interface LessonChecklistSummary {
  done: number;
  total: number;
  complete: boolean;
}

export interface ChecklistLessonShape {
  exercises?: ReadonlyArray<{
    type?: string;
    items?: ReadonlyArray<{ id?: string }>;
  }>;
}

export function isChecklistExerciseType(type: string | undefined): boolean {
  return type !== 'sentence-build' && type !== 'typed-fill';
}

export function checklistItemIds(lesson: ChecklistLessonShape): string[] {
  const ids: string[] = [];
  for (const exercise of lesson.exercises ?? []) {
    if (!isChecklistExerciseType(exercise.type)) continue;
    for (const item of exercise.items ?? []) {
      if (typeof item.id === 'string' && item.id.length > 0) {
        ids.push(item.id);
      }
    }
  }
  return ids;
}

export function summarizeLessonChecklist(
  lesson: ChecklistLessonShape,
  progress: ChecklistProgressDocument,
): LessonChecklistSummary {
  const ids = checklistItemIds(lesson);
  const done = ids.filter((id) => isChecklistItemDone(progress, id)).length;
  return {
    done,
    total: ids.length,
    complete: ids.length > 0 && done === ids.length,
  };
}

export interface SentenceTokenDiff {
  token: string;
  ok: boolean;
}

function tokenOrderForForm(
  tokens: readonly string[],
  form: string,
): string[] | null {
  const normalizedTokens = tokens.map((token) => normalizeAnswer(token));
  const target = normalizeAnswer(form);
  const used = new Array(tokens.length).fill(false);
  const path: string[] = [];

  function search(position: number): string[] | null {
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
      const found = search(position + token.length);
      if (found) return found;
      path.pop();
      used[index] = false;
    }
    return null;
  }

  return search(0);
}

export function expectedSentenceTokenOrder(
  tokens: readonly string[],
  answer: string,
  accepted: readonly string[] = [],
): string[] {
  for (const form of [answer, ...accepted]) {
    const order = tokenOrderForForm(tokens, form);
    if (order) return order;
  }
  return [];
}

export function diffSentenceSelection(
  selection: readonly string[],
  expectedOrder: readonly string[],
): SentenceTokenDiff[] {
  return selection.map((token, index) => ({
    token,
    ok:
      index < expectedOrder.length &&
      normalizeAnswer(token) === normalizeAnswer(expectedOrder[index] ?? ''),
  }));
}

export function findDictationItem(
  lesson: Pick<LessonViewLesson, 'text' | 'audio'>,
): LessonViewTextItem | null {
  const audioFiles = new Set((lesson.audio ?? []).map((entry) => entry.file));
  const candidates = (lesson.text ?? []).filter(
    (item) =>
      typeof item.audioRef === 'string' &&
      item.audioRef.length > 0 &&
      typeof item.hanzi === 'string' &&
      item.hanzi.length > 0 &&
      typeof item.pinyin === 'string' &&
      item.pinyin.length > 0 &&
      (audioFiles.size === 0 || audioFiles.has(item.audioRef)),
  );
  if (candidates.length === 0) return null;
  return (
    candidates.find(
      (item) => typeof item.speaker === 'string' && item.speaker.length > 0,
    ) ?? candidates[0] ?? null
  );
}

export interface DictationAttemptState {
  attempted: boolean;
  skipped: boolean;
}

export function canPeekDictation(state: DictationAttemptState): boolean {
  return state.attempted || state.skipped;
}

export interface OfflineBadgeEnvironment {
  serviceWorkerController?: unknown;
  online?: boolean;
}

export function shouldShowOfflineBadge(
  environment: OfflineBadgeEnvironment,
): boolean {
  return Boolean(environment.serviceWorkerController) || environment.online === false;
}
