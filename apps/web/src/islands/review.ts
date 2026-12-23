import lessonData from '../generated/lessons/17-他在做什么呢.json';
import { generateCards, type Card, type CardType, type LessonInput } from '../lib/cards.ts';
import {
  canGrade,
  initialDisclosureState,
  reduceDisclosure,
  type DisclosureEvent,
  type DisclosureState,
} from '../lib/disclosure.ts';
import {
  loadHelpSettings,
  type HelpSettings,
} from '../lib/help-settings.ts';
import { summarizeProgress } from '../lib/progress-summary.ts';
import { createStore, type ProgressStore } from '../lib/store.ts';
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

const LESSON = lessonData as unknown as LessonInput;
const LESSON_VOCAB = LESSON.vocab;
const CARDS = generateCards(LESSON);
const CARD_IDS = CARDS.map((card) => card.id);
const CARD_BY_ID = new Map(CARDS.map((card) => [card.id, card]));
const VOCAB_BY_ID = new Map(LESSON_VOCAB.map((vocab) => [vocab.id, vocab]));

interface HelpLine {
  label: string;
  value: string;
}

function formatThreshold(ms: number): string {
  const seconds = ms / 1000;
  return Number.isInteger(seconds) ? String(seconds) : seconds.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function audioRefForCard(card: Card): string | null {
  if (card.prompt.audioRef) return card.prompt.audioRef;
  const sourceId = card.id.split(':')[1];
  if (!sourceId) return null;
  return VOCAB_BY_ID.get(sourceId)?.audioRef ?? null;
}

function buildSessionQueue(store: ProgressStore): string[] {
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
  const queue: string[] = [];
  for (const cardId of [...due, ...unseen]) {
    if (seen.has(cardId)) continue;
    seen.add(cardId);
    queue.push(cardId);
  }
  return queue;
}

function buildHelpLines(card: Card, settings: HelpSettings): HelpLine[] {
  const lines: HelpLine[] = [];
  const help = card.help;

  if (card.type.startsWith('vocab-')) {
    if (card.type === 'vocab-recall') {
      lines.push({ label: '汉字', value: card.answer.text });
    }
    if (help.pinyin) lines.push({ label: '拼音', value: help.pinyin });
    if (help.pos) lines.push({ label: '词性', value: help.pos });

    let translation: string | undefined;
    if (settings.language === 'es') {
      translation = help.spanish ?? (card.type === 'vocab-recall' ? undefined : card.answer.text);
    } else {
      translation = card.type === 'vocab-recall' ? card.prompt.text : card.answer.text;
    }
    if (translation) {
      lines.push({
        label: settings.language === 'es' ? '西语' : '英语',
        value: translation,
      });
    }
    if (help.gloss && help.gloss !== translation) {
      lines.push({ label: '释义', value: help.gloss });
    }
  } else {
    lines.push({ label: '答案', value: card.answer.text });
    if (help.answerPinyin) {
      lines.push({ label: '拼音', value: help.answerPinyin });
    }
    if (help.answerSpanish) {
      lines.push({ label: '西语', value: help.answerSpanish });
    }
    if (help.explanation) {
      lines.push({ label: '说明', value: help.explanation });
    }
  }

  return lines.filter((line) => line.value.length > 0);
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

function initReview(root: HTMLElement): () => void {
  const summaryRemaining = mustElement<HTMLElement>(root, 'summary-remaining');
  const summaryDueToday = mustElement<HTMLElement>(root, 'summary-due-today');
  const summaryLearned = mustElement<HTMLElement>(root, 'summary-learned');
  const reviewStatus = mustElement<HTMLElement>(root, 'review-status');
  const cardPanel = mustElement<HTMLElement>(root, 'card-panel');
  const cardMeta = mustElement<HTMLElement>(root, 'card-meta');
  const promptEl = mustElement<HTMLElement>(root, 'card-prompt');
  const audioArea = mustElement<HTMLElement>(root, 'card-audio');
  const helpHint = mustElement<HTMLElement>(root, 'help-hint');
  const helpPanel = mustElement<HTMLElement>(root, 'help-panel');
  const skipButton = mustElement<HTMLButtonElement>(root, 'skip-button');
  const sessionDone = mustElement<HTMLElement>(root, 'session-done');
  const gradeButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>('.grade-button'),
  );

  let store: ProgressStore;
  try {
    store = createStore(localStorage);
  } catch {
    reviewStatus.textContent = '无法读取复习进度';
    cardPanel.hidden = true;
    return () => {};
  }

  const settings = loadHelpSettings(localStorage);
  const queue = buildSessionQueue(store);
  const sessionTotal = queue.length;
  let completed = 0;
  let current: Card | null = null;
  let disclosure: DisclosureState = initialDisclosureState();
  let pendingTimer: number | null = null;
  let renderToken = 0;
  let grading = false;
  let activeAudio: HTMLAudioElement | null = null;

  function updateSummary(): void {
    const summary = summarizeProgress(store.getDocument(), new Date(), {
      cardIds: CARD_IDS,
    });
    summaryRemaining.textContent = String(summary.remaining);
    summaryDueToday.textContent = String(summary.dueToday);
    summaryLearned.textContent = String(summary.learned);
  }

  function clearHelp(): void {
    helpPanel.replaceChildren();
    helpPanel.hidden = true;
  }

  function renderHelp(card: Card): void {
    const lines = buildHelpLines(card, settings);
    const nodes = lines.map((line) => {
      const p = document.createElement('p');
      const label = document.createElement('span');
      label.className = 'muted';
      label.textContent = `${line.label} `;
      const value = document.createElement('span');
      value.textContent = line.value;
      p.append(label, value);
      return p;
    });
    helpPanel.replaceChildren(...nodes);
    helpPanel.hidden = false;
  }

  function clearPendingTimer(): void {
    if (pendingTimer !== null) {
      window.clearTimeout(pendingTimer);
      pendingTimer = null;
    }
  }

  function syncDisclosure(): void {
    clearPendingTimer();
    if (disclosure.phase === 'hover-pending' && disclosure.pendingUntil !== null) {
      const remaining = Math.max(0, disclosure.pendingUntil - Date.now());
      pendingTimer = window.setTimeout(() => {
        pendingTimer = null;
        dispatchDisclosure({ type: 'tick', at: Date.now() });
      }, remaining);
    }

    if (current && disclosure.helpVisible) {
      renderHelp(current);
    } else {
      clearHelp();
    }

    const allowed = current !== null && canGrade(disclosure);
    for (const button of gradeButtons) {
      button.disabled = !allowed || grading;
    }
    skipButton.disabled = disclosure.skipped || grading;
    skipButton.textContent = disclosure.skipped ? '已跳过' : '跳过';
  }

  function dispatchDisclosure(event: DisclosureEvent): void {
    disclosure = reduceDisclosure(disclosure, event, {
      hoverThresholdMs: settings.hoverThresholdMs,
    });
    syncDisclosure();
  }

  function renderPrompt(card: Card): void {
    promptEl.replaceChildren();
    promptEl.className = 'prompt';

    if (card.type === 'vocab-recognition') {
      promptEl.classList.add('hanzi');
      promptEl.textContent = card.prompt.text ?? '';
      return;
    }

    if (card.type === 'vocab-recall') {
      promptEl.classList.add('recall-prompt');
      promptEl.textContent = card.prompt.text ?? '';
      return;
    }

    if (card.type === 'vocab-audio') {
      promptEl.textContent = '听音频，说出意思';
      return;
    }

    const instruction = card.prompt.instruction?.zh;
    if (instruction) {
      const instructionEl = document.createElement('span');
      instructionEl.className = 'muted prompt-instruction';
      instructionEl.textContent = instruction;
      promptEl.append(instructionEl);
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

    const text = document.createElement('p');
    text.className = 'exercise-prompt';
    text.textContent = card.prompt.text ?? '';
    promptEl.append(text);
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
    const button = document.createElement('button');
    button.type = 'button';
    button.className =
      card.type === 'vocab-audio' ? 'audio-button primary' : 'audio-button small';
    button.textContent = card.type === 'vocab-audio' ? '▶ 播放音频' : '▶ 播放';
    button.setAttribute('aria-label', `播放音频：${audioRef}`);

    const status = document.createElement('span');
    status.className = 'audio-status';
    status.setAttribute('role', 'status');

    audioArea.append(button, status);

    const markUnavailable = (): void => {
      if (token !== renderToken) return;
      status.textContent = '音频不可用';
      status.classList.add('audio-unavailable');
      button.disabled = true;
    };

    button.addEventListener('click', () => {
      if (token !== renderToken) return;
      if (activeAudio) activeAudio.pause();
      const audio = new Audio(url);
      activeAudio = audio;
      audio.addEventListener('error', markUnavailable);
      const playback = audio.play();
      if (playback) playback.catch(markUnavailable);
    });

    void fetch(url, { method: 'HEAD' })
      .then((response) => {
        if (token !== renderToken) return;
        if (!response.ok) markUnavailable();
      })
      .catch(() => {
        markUnavailable();
      });
  }

  function renderCard(card: Card): void {
    const token = ++renderToken;
    if (pendingTimer !== null) {
      window.clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    cardMeta.textContent = `${TYPE_LABELS[card.type]} · ${completed + 1} / ${sessionTotal}`;
    renderPrompt(card);
    renderAudio(card, token);
    helpHint.textContent = `悬停或长按 ${formatThreshold(settings.hoverThresholdMs)} 秒，或按住 ${HOLD_KEY} 键查看帮助`;
    clearHelp();
  }

  function showNextCard(): void {
    const nextId = queue.shift();
    if (!nextId) {
      current = null;
      renderToken += 1;
      clearPendingTimer();
      clearHelp();
      cardPanel.hidden = true;
      sessionDone.hidden = false;
      updateSummary();
      return;
    }

    const card = CARD_BY_ID.get(nextId);
    if (!card) {
      showNextCard();
      return;
    }

    current = card;
    disclosure = initialDisclosureState();
    cardPanel.hidden = false;
    sessionDone.hidden = true;
    renderCard(card);
    syncDisclosure();
  }

  async function handleGrade(grade: Grade): Promise<void> {
    if (!current || grading || !canGrade(disclosure)) return;
    grading = true;
    reviewStatus.textContent = '';
    syncDisclosure();

    const cardId = current.id;
    try {
      await store.grade(cardId, grade, new Date());
      grading = false;
      completed += 1;
      updateSummary();
      showNextCard();
    } catch {
      grading = false;
      reviewStatus.textContent = '保存失败，请重试';
      syncDisclosure();
    }
  }

  function handlePointerEnter(event: PointerEvent): void {
    if (!current || event.pointerType === 'touch') return;
    dispatchDisclosure({ type: 'pointer-enter', at: Date.now() });
  }

  function handlePointerLeave(event: PointerEvent): void {
    if (!current || event.pointerType === 'touch') return;
    dispatchDisclosure({ type: 'pointer-leave', at: Date.now() });
  }

  function handlePointerDown(event: PointerEvent): void {
    if (!current || event.pointerType !== 'touch') return;
    dispatchDisclosure({ type: 'touch-start', at: Date.now() });
  }

  function handlePointerEnd(event: PointerEvent): void {
    if (!current || event.pointerType !== 'touch') return;
    dispatchDisclosure({ type: 'touch-end', at: Date.now() });
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (!current || event.key !== HOLD_KEY || isEditableTarget(event.target)) return;
    event.preventDefault();
    dispatchDisclosure({ type: 'key-down', at: Date.now() });
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (!current || event.key !== HOLD_KEY || isEditableTarget(event.target)) return;
    dispatchDisclosure({ type: 'key-up', at: Date.now() });
  }

  function handleSkip(): void {
    if (!current) return;
    dispatchDisclosure({ type: 'skip', at: Date.now() });
  }

  function handleGradeClick(event: MouseEvent): void {
    const button = event.currentTarget as HTMLButtonElement;
    const grade = button.dataset.grade as Grade | undefined;
    if (!grade) return;
    void handleGrade(grade);
  }

  root.addEventListener('pointerenter', handlePointerEnter);
  root.addEventListener('pointerleave', handlePointerLeave);
  root.addEventListener('pointerdown', handlePointerDown);
  root.addEventListener('pointerup', handlePointerEnd);
  root.addEventListener('pointercancel', handlePointerEnd);
  skipButton.addEventListener('click', handleSkip);
  for (const button of gradeButtons) {
    button.addEventListener('click', handleGradeClick);
  }
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);

  updateSummary();
  showNextCard();

  return () => {
    renderToken += 1;
    clearPendingTimer();
    if (activeAudio) activeAudio.pause();
    root.removeEventListener('pointerenter', handlePointerEnter);
    root.removeEventListener('pointerleave', handlePointerLeave);
    root.removeEventListener('pointerdown', handlePointerDown);
    root.removeEventListener('pointerup', handlePointerEnd);
    root.removeEventListener('pointercancel', handlePointerEnd);
    skipButton.removeEventListener('click', handleSkip);
    for (const button of gradeButtons) {
      button.removeEventListener('click', handleGradeClick);
    }
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('keyup', handleKeyUp);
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
