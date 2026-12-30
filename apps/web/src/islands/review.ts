import lessonData from '../generated/lessons/17-他在做什么呢.json';
import {
  checkTypedFill,
  normalizeAnswer,
  type CheckableExerciseItem,
} from '../lib/answer-check.ts';
import {
  generateCards,
  type Card,
  type CardType,
  type LessonInput,
  type LessonVocabItem,
} from '../lib/cards.ts';
import {
  canGrade,
  initialDisclosureState,
  reduceDisclosure,
  type DisclosureEvent,
  type DisclosureState,
} from '../lib/disclosure.ts';
import {
  loadHelpSettings,
  type HelpLanguage,
  type HelpSettings,
} from '../lib/help-settings.ts';
import { probeAudio } from '../lib/audio-availability.ts';
import { summarizeProgress } from '../lib/progress-summary.ts';
import { createStore, type ProgressStore } from '../lib/store.ts';
import {
  previewGradeIntervals,
  type IntervalPreview,
} from '../lib/review-intervals.ts';
import {
  loadGradingMode,
  TOUCH_LONG_PRESS_MS,
  type GradingMode,
} from '../lib/settings-extra.ts';
import type { Grade } from '../lib/scheduler.ts';

// Hold this key to reveal help while pressed (documented default for §11.1 d).
const HOLD_KEY = '?';

const TYPE_LABELS: Record<CardType, string> = {
  'vocab-recognition': '认读',
  'vocab-recall': '回忆',
  'vocab-audio': '听力',
  'sentence-build': '组句',
  'typed-fill': '填空',
};

const GRADE_LABELS: Record<Grade, string> = {
  again: '重来',
  hard: '困难',
  good: '良好',
  easy: '容易',
};

interface RawLessonSentence {
  hanzi?: string;
  pinyin?: string;
}

interface RawLessonExample {
  hanzi?: string;
  pinyin?: string;
}

interface RawLessonLanguagePoint {
  examples?: RawLessonExample[];
}

interface RawLesson extends LessonInput {
  number?: number;
  sentences?: RawLessonSentence[];
  languagePoints?: RawLessonLanguagePoint[];
}

const LESSON = lessonData as unknown as RawLesson;
const LESSON_VOCAB = LESSON.vocab;
const LESSON_NUMBER = typeof LESSON.number === 'number' ? LESSON.number : 17;
const LESSON_LABEL = `第 ${LESSON_NUMBER} 课`;
const CARDS = generateCards(LESSON);
const CARD_IDS = CARDS.map((card) => card.id);
const CARD_BY_ID = new Map(CARDS.map((card) => [card.id, card]));
const VOCAB_BY_ID = new Map(LESSON_VOCAB.map((vocab) => [vocab.id, vocab]));

type AttemptKind = 'none' | 'typed' | 'skip' | 'help';

interface ItemState {
  attempt: AttemptKind;
  input: string;
  correct: boolean | null;
}

interface QueueEntry {
  cardId: string;
}

interface UndoSnapshot {
  progressJson: string;
  queue: QueueEntry[];
  currentCardId: string;
  item: ItemState;
  doneIds: string[];
  sessionDone: boolean;
  lang: HelpLanguage;
}

interface LastUndo {
  snapshot: UndoSnapshot;
  label: string;
}

type HelpSheetSource = 'hover' | 'key' | 'touch' | 'button';

interface CardAnswerInfo {
  targetHanzi: string;
  pinyin: string;
  glossEs: string;
  glossEn: string;
  rule: string;
  example: string;
}

function freshItemState(): ItemState {
  return { attempt: 'none', input: '', correct: null };
}

function formatThreshold(ms: number): string {
  const seconds = ms / 1000;
  return Number.isInteger(seconds)
    ? String(seconds)
    : seconds.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function audioRefForCard(card: Card): string | null {
  if (card.prompt.audioRef) return card.prompt.audioRef;
  const sourceId = card.id.split(':')[1];
  if (!sourceId) return null;
  return VOCAB_BY_ID.get(sourceId)?.audioRef ?? null;
}

function vocabForCard(card: Card): LessonVocabItem | undefined {
  const sourceId = card.id.split(':')[1];
  return sourceId ? VOCAB_BY_ID.get(sourceId) : undefined;
}

function cleanExampleHanzi(text: string): string {
  return text.replace(/（[^）]*）/gu, '').trim();
}

function findExampleForHanzi(hanzi: string): { hanzi: string; pinyin: string } | null {
  if (!hanzi) return null;
  for (const sentence of LESSON.sentences ?? []) {
    if (typeof sentence.hanzi === 'string' && sentence.hanzi.includes(hanzi)) {
      return {
        hanzi: cleanExampleHanzi(sentence.hanzi),
        pinyin: sentence.pinyin ?? '',
      };
    }
  }
  for (const point of LESSON.languagePoints ?? []) {
    for (const example of point.examples ?? []) {
      if (typeof example.hanzi === 'string' && example.hanzi.includes(hanzi)) {
        return {
          hanzi: cleanExampleHanzi(example.hanzi),
          pinyin: example.pinyin ?? '',
        };
      }
    }
  }
  return null;
}

function cardAnswerInfo(card: Card): CardAnswerInfo {
  const vocab = vocabForCard(card);
  let targetHanzi = '';
  if (card.type === 'vocab-recognition') targetHanzi = card.prompt.text ?? '';
  else if (card.type === 'vocab-recall') targetHanzi = card.answer.text;
  else if (card.type === 'vocab-audio') targetHanzi = vocab?.hanzi ?? '';
  else targetHanzi = card.answer.text;

  const pinyin =
    card.help.pinyin ?? vocab?.pinyin ?? card.help.answerPinyin ?? '';
  const glossEn =
    vocab?.english ??
    card.help.gloss ??
    (card.type === 'vocab-recognition' || card.type === 'vocab-audio'
      ? card.answer.text
      : '');
  const rawEs =
    card.help.spanish ?? vocab?.spanish ?? card.help.answerSpanish ?? '';
  const glossEs = rawEs || glossEn;
  const example = findExampleForHanzi(vocab?.hanzi ?? '');
  const exampleText = example
    ? `${example.hanzi}${example.pinyin ? `（${example.pinyin}）` : ''}`
    : '';

  return {
    targetHanzi,
    pinyin,
    glossEs,
    glossEn,
    rule: card.help.explanation ?? '',
    example: exampleText,
  };
}

function glossFor(info: CardAnswerInfo, lang: HelpLanguage): string {
  if (lang === 'en') return info.glossEn || info.glossEs;
  return info.glossEs || info.glossEn;
}

function normalizeGloss(text: string): string {
  return normalizeAnswer(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim()
    .replace(/\s+/gu, ' ');
}

function splitGlossCandidates(text: string): string[] {
  const raw = text.replace(/^\/|\/$/gu, '').trim();
  if (!raw) return [];
  const values = new Set<string>([raw]);
  for (const chunk of raw.split(/[/;,，；]/u)) {
    const trimmed = chunk.trim();
    if (trimmed) values.add(trimmed);
  }
  return [...values];
}

function isVocabMeaningCorrect(card: Card, input: string): boolean {
  const vocab = vocabForCard(card);
  const info = cardAnswerInfo(card);
  const candidates = new Set<string>();
  const add = (value: string | undefined): void => {
    if (!value) return;
    for (const part of splitGlossCandidates(value)) {
      const normalized = normalizeGloss(part);
      if (normalized) candidates.add(normalized);
    }
  };
  add(card.answer.text);
  for (const accepted of card.answer.accepted) add(accepted);
  add(info.glossEn);
  add(info.glossEs);
  if (vocab) {
    add(vocab.english);
    add(vocab.spanish);
  }
  const normalizedInput = normalizeGloss(input);
  return normalizedInput.length > 0 && candidates.has(normalizedInput);
}

function isVocabRecallCorrect(card: Card, input: string): boolean {
  const vocab = vocabForCard(card);
  const item: CheckableExerciseItem = {
    answer: card.answer.text,
    accepted: [card.answer.text],
  };
  const answerPinyin = vocab?.pinyin ?? card.help.pinyin;
  if (answerPinyin) item.answerPinyin = answerPinyin;
  return checkTypedFill(item, input).correct;
}

function isExerciseCorrect(card: Card, input: string): boolean {
  const item: CheckableExerciseItem = {
    answer: card.answer.text,
    accepted: card.answer.accepted,
  };
  if (card.help.answerPinyin) item.answerPinyin = card.help.answerPinyin;
  return checkTypedFill(item, input).correct;
}

function isTypedAttemptCorrect(card: Card, input: string): boolean {
  if (card.type === 'vocab-recognition' || card.type === 'vocab-audio') {
    return isVocabMeaningCorrect(card, input);
  }
  if (card.type === 'vocab-recall') {
    return isVocabRecallCorrect(card, input);
  }
  return isExerciseCorrect(card, input);
}

function tokenizeDiff(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (/[a-zA-Z]/u.test(trimmed)) {
    const normalized = normalizeGloss(trimmed);
    return normalized ? normalized.split(' ').filter(Boolean) : [];
  }
  return Array.from(
    trimmed.replace(/[，。！？、；：""''（）\s]/gu, ''),
  ).filter(Boolean);
}

function diffTargetFor(card: Card, info: CardAnswerInfo, input: string, lang: HelpLanguage): string {
  if (card.type === 'vocab-recognition' || card.type === 'vocab-audio') {
    return glossFor(info, lang);
  }
  if (card.type === 'vocab-recall') {
    return /[a-zA-Z]/u.test(input) ? info.pinyin : info.targetHanzi;
  }
  return card.answer.text;
}

function buildSessionQueue(store: ProgressStore): QueueEntry[] {
  const now = new Date();
  const document = store.getDocument();
  const due = store
    .dueCards(now)
    .map((entry) => entry.cardId)
    .filter((cardId) => CARD_BY_ID.has(cardId));
  // New cards have no stored state yet, so the store cannot list them in dueCards;
  // include them as immediately available until they are first graded.
  const unseen = CARDS.filter((card) => !(card.id in document.cards)).map(
    (card) => card.id,
  );
  const seen = new Set<string>();
  const queue: QueueEntry[] = [];
  for (const cardId of [...due, ...unseen]) {
    if (seen.has(cardId)) continue;
    seen.add(cardId);
    queue.push({ cardId });
  }
  return queue;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
}

function mustElement<T extends HTMLElement>(root: ParentNode, id: string): T {
  const element = root.querySelector<T>(`#${id}`);
  if (!element) throw new Error(`Missing review island element #${id}`);
  return element;
}

function renderRuby(element: HTMLElement, base: string, pinyin: string): void {
  element.replaceChildren();
  if (!base) return;
  if (!pinyin) {
    element.textContent = base;
    return;
  }
  const ruby = document.createElement('ruby');
  ruby.append(document.createTextNode(base));
  const rt = document.createElement('rt');
  rt.textContent = pinyin;
  ruby.append(rt);
  element.append(ruby);
}

function initReview(root: HTMLElement): () => void {
  const progressCount = mustElement<HTMLElement>(root, 'progress-count');
  const progressMeta = mustElement<HTMLElement>(root, 'progress-meta');
  const undoButton = mustElement<HTMLButtonElement>(root, 'undo-button');
  const reviewStatus = mustElement<HTMLElement>(root, 'review-status');
  const cardPanel = mustElement<HTMLElement>(root, 'card-panel');
  const cardMeta = mustElement<HTMLElement>(root, 'card-meta');
  const helpButton = mustElement<HTMLButtonElement>(root, 'help-button');
  const promptInstruction = mustElement<HTMLElement>(root, 'prompt-instruction');
  const promptEl = mustElement<HTMLElement>(root, 'card-prompt');
  const audioArea = mustElement<HTMLElement>(root, 'card-audio');
  const attemptBox = mustElement<HTMLElement>(root, 'attempt-box');
  const answerLabel = mustElement<HTMLElement>(root, 'answer-label');
  const answerInput = mustElement<HTMLInputElement>(root, 'answer-input');
  const submitButton = mustElement<HTMLButtonElement>(root, 'submit-button');
  const skipButton = mustElement<HTMLButtonElement>(root, 'skip-button');
  const helpHint = mustElement<HTMLElement>(root, 'help-hint');
  const answerPanel = mustElement<HTMLElement>(root, 'answer-panel');
  const feedbackStatus = mustElement<HTMLElement>(root, 'feedback-status');
  const answerRuby = mustElement<HTMLElement>(root, 'answer-ruby');
  const glossLine = mustElement<HTMLElement>(root, 'gloss-line');
  const langEs = mustElement<HTMLButtonElement>(root, 'lang-es');
  const langEn = mustElement<HTMLButtonElement>(root, 'lang-en');
  const diffBlock = mustElement<HTMLElement>(root, 'diff-block');
  const diffTokens = mustElement<HTMLElement>(root, 'diff-tokens');
  const diffLegend = mustElement<HTMLElement>(root, 'diff-legend');
  const ruleLine = mustElement<HTMLElement>(root, 'rule-line');
  const exampleLine = mustElement<HTMLElement>(root, 'example-line');
  const recycleLine = mustElement<HTMLElement>(root, 'recycle-line');
  const gradeArea = mustElement<HTMLElement>(root, 'grade-area');
  const gradeHint = mustElement<HTMLElement>(root, 'grade-hint');
  const gradeButtons = mustElement<HTMLElement>(root, 'grade-buttons');
  const sessionDoneEl = mustElement<HTMLElement>(root, 'session-done');
  const doneCount = mustElement<HTMLElement>(root, 'done-count');
  const doneTitle = mustElement<HTMLElement>(root, 'done-title');
  const helpSheetWrap = mustElement<HTMLElement>(root, 'help-sheet-wrap');
  const helpClose = mustElement<HTMLButtonElement>(root, 'help-close');
  const helpHanzi = mustElement<HTMLElement>(root, 'help-hanzi');
  const helpPinyin = mustElement<HTMLElement>(root, 'help-pinyin');
  const helpLangEs = mustElement<HTMLButtonElement>(root, 'help-lang-es');
  const helpLangEn = mustElement<HTMLButtonElement>(root, 'help-lang-en');
  const helpGloss = mustElement<HTMLElement>(root, 'help-gloss');
  const helpExample = mustElement<HTMLElement>(root, 'help-example');
  const helpHintText = mustElement<HTMLElement>(root, 'help-hint-text');

  let store: ProgressStore;
  try {
    store = createStore(localStorage);
  } catch {
    reviewStatus.textContent = '无法读取复习进度';
    cardPanel.hidden = true;
    return () => {};
  }

  const settings: HelpSettings = loadHelpSettings(localStorage);
  const gradingMode: GradingMode = loadGradingMode(localStorage);
  let lang: HelpLanguage = settings.language;
  let queue: QueueEntry[] = buildSessionQueue(store);
  const sessionTotal = queue.length;
  const doneIds = new Set<string>();
  let current: Card | null = null;
  let itemState: ItemState = freshItemState();
  let disclosure: DisclosureState = initialDisclosureState();
  let pendingTimer: number | null = null;
  let cardToken = 0;
  let grading = false;
  let sessionDone = false;
  let lastUndo: LastUndo | null = null;
  let currentPreviews: Record<Grade, IntervalPreview> | null = null;
  let activeAudio: HTMLAudioElement | null = null;
  let audioReplays = 0;
  let audioSpeed = 1;

  let pendingGestureSource: HelpSheetSource = 'hover';
  let helpSheetSource: HelpSheetSource | null = null;
  let helpSheetTrigger: HTMLElement | null = null;

  function isRevealed(): boolean {
    return itemState.attempt !== 'none';
  }

  function currentProgressPosition(): number {
    if (sessionTotal === 0) return 0;
    if (!current) return sessionTotal;
    const done = doneIds.size;
    const position = doneIds.has(current.id) ? done : done + 1;
    return Math.min(sessionTotal, Math.max(1, position));
  }

  function renderHeader(): void {
    const summary = summarizeProgress(store.getDocument(), new Date(), {
      cardIds: CARD_IDS,
    });
    const position = current
      ? currentProgressPosition()
      : sessionDone
        ? sessionTotal
        : 0;
    progressCount.textContent = `${position}/${sessionTotal}`;
    progressMeta.textContent = `到期 ${summary.dueToday} · 已学 ${summary.learned}`;
    undoButton.disabled = lastUndo === null;
    undoButton.setAttribute(
      'aria-label',
      lastUndo ? `撤销上一次评分：${lastUndo.label}` : '撤销上一次评分',
    );
    if (sessionDone) {
      doneCount.textContent = `${doneIds.size}/${sessionTotal}`;
      doneTitle.textContent = `${doneIds.size} 张已评完`;
    }
  }

  function clearPendingTimer(): void {
    if (pendingTimer !== null) {
      window.clearTimeout(pendingTimer);
      pendingTimer = null;
    }
  }

  function schedulePendingTick(): void {
    clearPendingTimer();
    if (disclosure.phase === 'hover-pending' && disclosure.pendingUntil !== null) {
      const remaining = Math.max(0, disclosure.pendingUntil - Date.now());
      pendingTimer = window.setTimeout(() => {
        pendingTimer = null;
        dispatchDisclosure({ type: 'tick', at: Date.now() });
      }, remaining);
    }
  }

  function helpHintForCurrent(): string {
    if (isRevealed()) {
      return '已解锁评分：看答案、差异和规则后，在下方选择。';
    }
    return `提交、跳过或点 ? 提示后才能评分。长按汉字 ${formatThreshold(TOUCH_LONG_PRESS_MS)} 秒看提示；桌面悬停 ${formatThreshold(settings.hoverThresholdMs)} 秒（仅桌面）。`;
  }

  function promptInstructionFor(card: Card): string {
    switch (card.type) {
      case 'vocab-recognition':
        return '先回想意思：输入答案或跳过，再显示答案与规则。';
      case 'vocab-recall':
        return '先回想汉字：输入汉字或拼音，再显示答案与规则。';
      case 'vocab-audio':
        return '先听音频：输入意思或跳过，再显示答案与规则。';
      case 'sentence-build':
        return `${card.prompt.instruction?.zh ?? '组句'}：输入句子或跳过，再显示答案。`;
      case 'typed-fill':
        return `${card.prompt.instruction?.zh ?? '填空'}：输入答案或跳过，再显示答案。`;
    }
  }

  function answerLabelFor(card: Card): string {
    if (card.type === 'vocab-recognition' || card.type === 'vocab-audio') {
      return '你的答案（西语 / 英语，可跳过）';
    }
    if (card.type === 'vocab-recall') {
      return '你的答案（汉字或拼音，可跳过）';
    }
    return '你的答案（可跳过）';
  }

  function placeholderFor(card: Card): string {
    if (card.type === 'vocab-recall') return '写下汉字或拼音';
    if (card.type === 'sentence-build') return '写下句子';
    if (card.type === 'typed-fill') return '写下答案';
    return '写下你想到的意思';
  }

  function renderPrompt(card: Card): void {
    promptEl.replaceChildren();
    promptEl.className = 'rv-prompt';

    if (card.type === 'vocab-recognition') {
      const p = document.createElement('p');
      p.className = 'prompt-hanzi';
      p.lang = 'zh-CN';
      p.textContent = card.prompt.text ?? '';
      promptEl.append(p);
      return;
    }

    if (card.type === 'vocab-recall') {
      const p = document.createElement('p');
      p.className = 'recall-prompt';
      p.lang = 'en';
      p.textContent = card.prompt.text ?? '';
      promptEl.append(p);
      return;
    }

    if (card.type === 'vocab-audio') {
      const p = document.createElement('p');
      p.className = 'recall-prompt';
      p.textContent = '听音频，说出意思';
      promptEl.append(p);
      return;
    }

    if (
      card.type === 'sentence-build' &&
      card.prompt.tokens &&
      card.prompt.tokens.length > 0
    ) {
      const list = document.createElement('div');
      list.className = 'token-list';
      for (const token of card.prompt.tokens) {
        const chip = document.createElement('span');
        chip.className = 'token';
        chip.textContent = token;
        list.append(chip);
      }
      promptEl.append(list);
      return;
    }

    const p = document.createElement('p');
    p.className = 'exercise-prompt serif';
    p.lang = 'zh-CN';
    p.textContent = card.prompt.text ?? '';
    promptEl.append(p);
  }

  function renderAudio(card: Card, token: number): void {
    audioArea.replaceChildren();
    const audioRef = audioRefForCard(card);
    if (!audioRef) {
      audioArea.hidden = true;
      return;
    }
    audioArea.hidden = false;

    const url = `/audio/${encodeURIComponent(audioRef)}`;
    const playButton = document.createElement('button');
    playButton.type = 'button';
    playButton.className = 'btn primary small';
    playButton.textContent = '▶ 播放读音';
    playButton.setAttribute('aria-label', `播放音频：${audioRef}`);

    const status = document.createElement('span');
    status.className = 'audio-status';
    status.setAttribute('role', 'status');
    status.textContent = `已播 ${audioReplays} 次`;

    const speedButton = document.createElement('button');
    speedButton.type = 'button';
    speedButton.className = 'btn small';
    speedButton.textContent = audioSpeed === 0.8 ? '0.8×' : '1×';
    speedButton.setAttribute('aria-label', `语速 ${audioSpeed} 倍`);
    speedButton.setAttribute('aria-pressed', audioSpeed === 0.8 ? 'true' : 'false');

    audioArea.append(playButton, status, speedButton);

    const markUnavailable = (): void => {
      if (token !== cardToken) return;
      status.textContent = '音频不可用';
      status.classList.add('audio-unavailable');
      playButton.disabled = true;
      speedButton.disabled = true;
    };

    playButton.addEventListener('click', () => {
      if (token !== cardToken) return;
      if (activeAudio) activeAudio.pause();
      const audio = new Audio(url);
      activeAudio = audio;
      audio.playbackRate = audioSpeed;
      let counted = false;
      audio.addEventListener('playing', () => {
        if (token !== cardToken) return;
        if (!counted) {
          counted = true;
          audioReplays += 1;
        }
        playButton.textContent = '播放中…';
        status.textContent = `播放中… · 已播 ${audioReplays} 次`;
      });
      audio.addEventListener('ended', () => {
        if (token !== cardToken) return;
        playButton.textContent = '▶ 再播一次';
        status.textContent = `已播 ${audioReplays} 次`;
      });
      audio.addEventListener('error', markUnavailable);
      const playback = audio.play();
      if (playback) playback.catch(markUnavailable);
    });

    speedButton.addEventListener('click', () => {
      if (token !== cardToken) return;
      audioSpeed = audioSpeed === 1 ? 0.8 : 1;
      speedButton.textContent = audioSpeed === 0.8 ? '0.8×' : '1×';
      speedButton.setAttribute('aria-label', `语速 ${audioSpeed} 倍`);
      speedButton.setAttribute(
        'aria-pressed',
        audioSpeed === 0.8 ? 'true' : 'false',
      );
      if (activeAudio) activeAudio.playbackRate = audioSpeed;
    });

    void probeAudio(url).then((available) => {
      if (token !== cardToken) return;
      if (!available) markUnavailable();
    });
  }

  function renderAnswerPanel(card: Card, info: CardAnswerInfo): void {
    if (!isRevealed()) {
      answerPanel.hidden = true;
      return;
    }
    answerPanel.hidden = false;

    if (itemState.attempt === 'typed' && itemState.correct) {
      feedbackStatus.className = 'status-line correct';
      feedbackStatus.textContent = '✓ 意思吻合';
    } else if (itemState.attempt === 'typed') {
      feedbackStatus.className = 'status-line wrong';
      feedbackStatus.textContent = '✕ 不一致：对照差异与规则';
    } else if (itemState.attempt === 'skip') {
      feedbackStatus.className = 'status-line neutral';
      feedbackStatus.textContent = '↷ 已跳过：先看答案';
    } else {
      feedbackStatus.className = 'status-line neutral';
      feedbackStatus.textContent = '? 已看提示：不计为答对';
    }

    renderRuby(answerRuby, info.targetHanzi, info.pinyin);
    glossLine.textContent = glossFor(info, lang);
    glossLine.lang = lang === 'en' ? 'en' : 'es';
    langEs.setAttribute('aria-pressed', lang === 'es' ? 'true' : 'false');
    langEn.setAttribute('aria-pressed', lang === 'en' ? 'true' : 'false');

    if (itemState.attempt === 'typed') {
      diffBlock.hidden = false;
      diffTokens.replaceChildren();
      const inputTokens = tokenizeDiff(itemState.input);
      const targetText = diffTargetFor(card, info, itemState.input, lang);
      const targetTokens = tokenizeDiff(targetText);
      const targetSet = new Set(targetTokens);
      if (inputTokens.length === 0) {
        diffLegend.textContent = '未输入有效答案。';
      } else {
        for (const token of inputTokens) {
          const ok = itemState.correct === true || targetSet.has(token);
          const span = document.createElement('span');
          span.className = `tok ${ok ? 'ok' : 'bad'}`;
          span.textContent = `${ok ? '✓' : '✕'} ${token}`;
          diffTokens.append(span);
        }
        if (itemState.correct) {
          diffLegend.textContent = '✓ 匹配：你的答案命中可接受答案。';
        } else {
          const extra = inputTokens.filter((token) => !targetSet.has(token));
          const missing = targetTokens.filter(
            (token) => !inputTokens.includes(token),
          );
          const parts = [
            extra.length ? `✕ 不匹配：${extra.join('、')}` : '✕ 不匹配：无',
            missing.length ? `↳ 漏掉：${missing.join('、')}` : '↳ 漏掉：无',
          ];
          diffLegend.textContent = parts.join(' · ');
        }
      }
    } else {
      diffBlock.hidden = true;
      diffTokens.replaceChildren();
      diffLegend.textContent = '';
    }

    if (info.rule) {
      ruleLine.hidden = false;
      ruleLine.textContent = `规则：${info.rule}`;
    } else {
      ruleLine.hidden = true;
      ruleLine.textContent = '';
    }

    if (info.example) {
      exampleLine.hidden = false;
      exampleLine.textContent = `例：${info.example}`;
    } else {
      exampleLine.hidden = true;
      exampleLine.textContent = '';
    }

    if (itemState.attempt === 'typed' && itemState.correct) {
      recycleLine.textContent =
        '本轮不再出现 · 按「良好」按间隔复查；按「重来」：稍后会在本次会话再出现。';
    } else {
      recycleLine.textContent = '↻ 稍后会在本次会话再出现。';
    }
  }

  function renderGradeArea(): void {
    const unlocked =
      current !== null &&
      !sessionDone &&
      (isRevealed() || canGrade(disclosure));
    gradeArea.hidden = !unlocked;
    if (!unlocked) {
      gradeButtons.replaceChildren();
      gradeHint.textContent =
        '先作答、跳过或看 ? 提示，再评分。评分选项在揭晓后出现。';
      return;
    }

    const grades: Grade[] =
      gradingMode === '4' ? ['again', 'hard', 'good', 'easy'] : ['again', 'good'];
    gradeButtons.className = `grade-buttons ${gradingMode === '4' ? 'four' : 'two'}`;
    gradeButtons.replaceChildren();

    for (const grade of grades) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `grade-button${grade === 'good' ? ' good' : ''}`;
      button.dataset.grade = grade;
      button.disabled = grading;

      const labelSpan = document.createElement('span');
      labelSpan.className = 'grade-label';
      labelSpan.textContent = GRADE_LABELS[grade];

      const intervalSpan = document.createElement('span');
      intervalSpan.className = 'grade-interval';
      intervalSpan.textContent = currentPreviews?.[grade]?.label ?? '…';

      button.append(labelSpan, intervalSpan);
      button.addEventListener('click', () => {
        void handleGrade(grade);
      });
      gradeButtons.append(button);
    }

    if (gradingMode === '4') {
      gradeHint.textContent =
        '四档评分：重来 / 困难 / 良好 / 容易（按偏好可选）；可随时撤销。';
    } else {
      gradeHint.textContent =
        '两档评分：重来 / 良好（简化默认）；可随时撤销。';
    }
  }

  function renderCard(card: Card, resetMedia: boolean, token: number): void {
    renderHeader();
    cardMeta.textContent = `${TYPE_LABELS[card.type]} · ${LESSON_LABEL} · 第 ${currentProgressPosition()}/${sessionTotal} 张`;
    renderPrompt(card);
    if (resetMedia) {
      currentPreviews = null;
      audioReplays = 0;
      audioSpeed = 1;
      if (activeAudio) {
        activeAudio.pause();
        activeAudio = null;
      }
      renderAudio(card, token);
    }

    const info = cardAnswerInfo(card);
    const revealed = isRevealed();
    promptInstruction.textContent = revealed
      ? '答案已显示：对照差异与规则，再评分。'
      : promptInstructionFor(card);
    attemptBox.hidden = revealed;
    answerLabel.textContent = answerLabelFor(card);
    answerInput.placeholder = placeholderFor(card);
    answerInput.value = itemState.input;
    renderAnswerPanel(card, info);
    renderGradeArea();
    helpHint.textContent = helpHintForCurrent();
  }

  function renderHelpSheet(card: Card): void {
    const info = cardAnswerInfo(card);
    helpHanzi.textContent = info.targetHanzi;
    helpPinyin.textContent = info.pinyin;
    const gloss = glossFor(info, lang);
    helpGloss.textContent = gloss;
    helpGloss.lang = lang === 'en' ? 'en' : 'es';
    helpLangEs.setAttribute('aria-pressed', lang === 'es' ? 'true' : 'false');
    helpLangEn.setAttribute('aria-pressed', lang === 'en' ? 'true' : 'false');
    if (info.example) {
      helpExample.hidden = false;
      helpExample.textContent = `例：${info.example}`;
    } else {
      helpExample.hidden = true;
      helpExample.textContent = '';
    }
    helpHintText.textContent = `点 ?、长按汉字 ${formatThreshold(TOUCH_LONG_PRESS_MS)} 秒打开；桌面悬停 ${formatThreshold(settings.hoverThresholdMs)} 秒（仅桌面，手机无效）。打开提示会记录为「已看提示」并解锁评分。`;
  }

  function openHelpSheet(card: Card, source: HelpSheetSource): void {
    helpSheetSource = source;
    const active = document.activeElement;
    helpSheetTrigger =
      source === 'button'
        ? helpButton
        : active instanceof HTMLElement
          ? active
          : helpButton;
    renderHelpSheet(card);
    helpSheetWrap.hidden = false;
    if (source !== 'hover') helpClose.focus();
  }

  function closeHelpSheet(restoreFocus = true): void {
    if (helpSheetWrap.hidden) {
      helpSheetSource = null;
      return;
    }
    helpSheetWrap.hidden = true;
    const trigger = helpSheetTrigger;
    helpSheetSource = null;
    helpSheetTrigger = null;
    if (restoreFocus && trigger && trigger.isConnected) trigger.focus();
  }

  function revealItemForHelp(): void {
    if (!current) return;
    if (itemState.attempt === 'none') {
      itemState = {
        attempt: 'help',
        input: answerInput.value.trim(),
        correct: null,
      };
      renderCard(current, false, cardToken);
    }
  }

  function dispatchDisclosure(
    event: DisclosureEvent,
    thresholdMs = settings.hoverThresholdMs,
  ): void {
    const previousVisible = disclosure.helpVisible;
    disclosure = reduceDisclosure(disclosure, event, {
      hoverThresholdMs: thresholdMs,
    });
    schedulePendingTick();

    if (disclosure.helpVisible && !previousVisible && current) {
      const source = pendingGestureSource;
      revealItemForHelp();
      openHelpSheet(current, source);
    }

    if (!disclosure.helpVisible && previousVisible) {
      if (helpSheetSource === 'hover' || helpSheetSource === 'key') {
        closeHelpSheet(false);
      }
    }
    if (current) renderGradeArea();
  }

  function loadPreviews(card: Card, token: number): void {
    currentPreviews = null;
    const state = store.getDocument().cards[card.id] ?? null;
    void previewGradeIntervals(state, new Date(), card.id)
      .then((previews) => {
        if (token !== cardToken) return;
        currentPreviews = previews;
        if (current && current.id === card.id) renderGradeArea();
      })
      .catch(() => {
        if (token !== cardToken) return;
        currentPreviews = null;
        if (current && current.id === card.id) renderGradeArea();
      });
  }

  function startCard(entry: QueueEntry): void {
    const card = CARD_BY_ID.get(entry.cardId);
    if (!card) {
      showNextCard();
      return;
    }
    cardToken += 1;
    current = card;
    itemState = freshItemState();
    disclosure = initialDisclosureState();
    clearPendingTimer();
    closeHelpSheet(false);
    sessionDone = false;
    cardPanel.hidden = false;
    sessionDoneEl.hidden = true;
    renderCard(card, true, cardToken);
    loadPreviews(card, cardToken);
  }

  function showNextCard(): void {
    const next = queue.shift();
    if (!next) {
      current = null;
      cardToken += 1;
      clearPendingTimer();
      closeHelpSheet(false);
      if (activeAudio) {
        activeAudio.pause();
        activeAudio = null;
      }
      sessionDone = true;
      cardPanel.hidden = true;
      sessionDoneEl.hidden = false;
      renderHeader();
      return;
    }
    startCard(next);
  }

  function setLang(next: HelpLanguage): void {
    if (lang === next) return;
    lang = next;
    if (current) {
      renderCard(current, false, cardToken);
      if (!helpSheetWrap.hidden) renderHelpSheet(current);
    }
  }

  function submitTyped(): void {
    if (!current || isRevealed() || sessionDone) return;
    const raw = answerInput.value.trim();
    if (!raw) {
      helpHint.textContent = '请先写下答案；不会就点「不会，跳过」。';
      answerInput.focus();
      return;
    }
    itemState = {
      attempt: 'typed',
      input: raw,
      correct: isTypedAttemptCorrect(current, raw),
    };
    renderCard(current, false, cardToken);
  }

  function skipCard(): void {
    if (!current || isRevealed() || sessionDone) return;
    dispatchDisclosure({ type: 'skip', at: Date.now() });
    itemState = {
      attempt: 'skip',
      input: answerInput.value.trim(),
      correct: null,
    };
    renderCard(current, false, cardToken);
  }

  async function handleGrade(grade: Grade): Promise<void> {
    if (
      !current ||
      grading ||
      sessionDone ||
      !(isRevealed() || canGrade(disclosure))
    ) {
      return;
    }
    grading = true;
    reviewStatus.textContent = '';
    const card = current;
    const token = cardToken;
    const progressJson = store.exportJson();
    const snapshot: UndoSnapshot = {
      progressJson,
      queue: queue.map((entry) => ({ ...entry })),
      currentCardId: card.id,
      item: { ...itemState },
      doneIds: [...doneIds],
      sessionDone,
      lang,
    };
    const shouldRecycle =
      grade === 'again' ||
      itemState.attempt !== 'typed' ||
      itemState.correct !== true;
    renderGradeArea();

    try {
      await store.grade(card.id, grade, new Date());
      if (token !== cardToken) {
        grading = false;
        return;
      }
      grading = false;
      lastUndo = { snapshot, label: GRADE_LABELS[grade] };
      doneIds.add(card.id);
      if (shouldRecycle) queue.push({ cardId: card.id });
      showNextCard();
    } catch {
      grading = false;
      reviewStatus.textContent = '保存失败，请重试';
      if (current === card) renderGradeArea();
    }
  }

  function undoGrade(): void {
    if (!lastUndo) return;
    const { snapshot } = lastUndo;
    try {
      store.importJson(snapshot.progressJson);
    } catch {
      reviewStatus.textContent = '撤销失败：无法恢复进度';
      return;
    }
    queue = snapshot.queue.map((entry) => ({ ...entry }));
    for (const id of [...doneIds]) doneIds.delete(id);
    for (const id of snapshot.doneIds) doneIds.add(id);
    sessionDone = snapshot.sessionDone;
    lang = snapshot.lang;
    itemState = { ...snapshot.item };
    disclosure = initialDisclosureState();
    lastUndo = null;
    grading = false;
    const card = CARD_BY_ID.get(snapshot.currentCardId) ?? null;
    current = card;
    cardToken += 1;
    const token = cardToken;
    clearPendingTimer();
    closeHelpSheet(false);
    if (card) {
      sessionDone = false;
      cardPanel.hidden = false;
      sessionDoneEl.hidden = true;
      renderCard(card, true, token);
      loadPreviews(card, token);
    } else {
      renderHeader();
    }
    reviewStatus.textContent = '已撤销上一次评分';
  }

  function handleHelpButtonClick(): void {
    if (!current) return;
    if (!helpSheetWrap.hidden) {
      closeHelpSheet(true);
      return;
    }
    pendingGestureSource = 'button';
    dispatchDisclosure({ type: 'key-down', at: Date.now() });
    pendingGestureSource = 'button';
    dispatchDisclosure({ type: 'key-up', at: Date.now() });
  }

  function handlePointerEnter(event: PointerEvent): void {
    if (!current || event.pointerType === 'touch') return;
    if (!window.matchMedia('(hover: hover)').matches) return;
    pendingGestureSource = 'hover';
    dispatchDisclosure({ type: 'pointer-enter', at: Date.now() });
  }

  function handlePointerLeave(event: PointerEvent): void {
    if (!current || event.pointerType === 'touch') return;
    dispatchDisclosure({ type: 'pointer-leave', at: Date.now() });
  }

  function handlePointerDown(event: PointerEvent): void {
    if (!current || event.pointerType === 'mouse') return;
    pendingGestureSource = 'touch';
    dispatchDisclosure(
      { type: 'touch-start', at: Date.now() },
      TOUCH_LONG_PRESS_MS,
    );
  }

  function handleWindowPointerEnd(event: PointerEvent): void {
    if (!current || event.pointerType === 'mouse') return;
    dispatchDisclosure({ type: 'touch-end', at: Date.now() });
  }

  function handlePromptContextMenu(event: Event): void {
    if (current) event.preventDefault();
  }

  function handleDocumentKeyDown(event: KeyboardEvent): void {
    if (
      event.key === 'Escape' &&
      (!helpSheetWrap.hidden ||
        disclosure.phase === 'revealed' ||
        disclosure.phase === 'hover-pending')
    ) {
      event.preventDefault();
      clearPendingTimer();
      disclosure = reduceDisclosure(
        disclosure,
        { type: 'pointer-leave', at: Date.now() },
        { hoverThresholdMs: settings.hoverThresholdMs },
      );
      closeHelpSheet(true);
      if (current) renderGradeArea();
      return;
    }
    if (
      !current ||
      event.key !== HOLD_KEY ||
      isEditableTarget(event.target)
    ) {
      return;
    }
    event.preventDefault();
    pendingGestureSource = 'key';
    dispatchDisclosure({ type: 'key-down', at: Date.now() });
  }

  function handleDocumentKeyUp(event: KeyboardEvent): void {
    if (
      !current ||
      event.key !== HOLD_KEY ||
      isEditableTarget(event.target)
    ) {
      return;
    }
    dispatchDisclosure({ type: 'key-up', at: Date.now() });
  }

  function handleHelpSheetBackdrop(event: MouseEvent): void {
    if (event.target === helpSheetWrap) closeHelpSheet(true);
  }

  function handleUndoClick(): void {
    undoGrade();
  }

  function handleSubmitClick(): void {
    submitTyped();
  }

  function handleSkipClick(): void {
    skipCard();
  }

  function handleAnswerKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitTyped();
    }
  }

  function handleLangEsClick(): void {
    setLang('es');
  }

  function handleLangEnClick(): void {
    setLang('en');
  }

  function handleHelpCloseClick(): void {
    closeHelpSheet(true);
  }

  undoButton.addEventListener('click', handleUndoClick);
  helpButton.addEventListener('click', handleHelpButtonClick);
  submitButton.addEventListener('click', handleSubmitClick);
  skipButton.addEventListener('click', handleSkipClick);
  answerInput.addEventListener('keydown', handleAnswerKeyDown);
  langEs.addEventListener('click', handleLangEsClick);
  langEn.addEventListener('click', handleLangEnClick);
  helpLangEs.addEventListener('click', handleLangEsClick);
  helpLangEn.addEventListener('click', handleLangEnClick);
  helpClose.addEventListener('click', handleHelpCloseClick);
  helpSheetWrap.addEventListener('click', handleHelpSheetBackdrop);
  promptEl.addEventListener('pointerenter', handlePointerEnter);
  promptEl.addEventListener('pointerleave', handlePointerLeave);
  promptEl.addEventListener('pointerdown', handlePointerDown);
  promptEl.addEventListener('contextmenu', handlePromptContextMenu);
  window.addEventListener('pointerup', handleWindowPointerEnd);
  window.addEventListener('pointercancel', handleWindowPointerEnd);
  document.addEventListener('keydown', handleDocumentKeyDown);
  document.addEventListener('keyup', handleDocumentKeyUp);

  renderHeader();
  showNextCard();

  return () => {
    cardToken += 1;
    clearPendingTimer();
    if (activeAudio) activeAudio.pause();
    undoButton.removeEventListener('click', handleUndoClick);
    helpButton.removeEventListener('click', handleHelpButtonClick);
    submitButton.removeEventListener('click', handleSubmitClick);
    skipButton.removeEventListener('click', handleSkipClick);
    answerInput.removeEventListener('keydown', handleAnswerKeyDown);
    langEs.removeEventListener('click', handleLangEsClick);
    langEn.removeEventListener('click', handleLangEnClick);
    helpLangEs.removeEventListener('click', handleLangEsClick);
    helpLangEn.removeEventListener('click', handleLangEnClick);
    helpClose.removeEventListener('click', handleHelpCloseClick);
    helpSheetWrap.removeEventListener('click', handleHelpSheetBackdrop);
    promptEl.removeEventListener('pointerenter', handlePointerEnter);
    promptEl.removeEventListener('pointerleave', handlePointerLeave);
    promptEl.removeEventListener('pointerdown', handlePointerDown);
    promptEl.removeEventListener('contextmenu', handlePromptContextMenu);
    window.removeEventListener('pointerup', handleWindowPointerEnd);
    window.removeEventListener('pointercancel', handleWindowPointerEnd);
    document.removeEventListener('keydown', handleDocumentKeyDown);
    document.removeEventListener('keyup', handleDocumentKeyUp);
  };
}

let cleanup: (() => void) | null = null;

function setupReview(): void {
  const root = document.getElementById('review-island');
  if (!root) {
    cleanup?.();
    cleanup = null;
    return;
  }
  if (cleanup && root.dataset.reviewReady === 'true') return;
  cleanup?.();
  root.dataset.reviewReady = 'true';
  cleanup = initReview(root);
}

document.addEventListener('astro:page-load', setupReview);
document.addEventListener('astro:before-swap', () => {
  cleanup?.();
  cleanup = null;
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupReview, { once: true });
} else {
  setupReview();
}
