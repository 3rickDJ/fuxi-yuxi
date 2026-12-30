import {
  checkSentenceBuild,
  checkTypedFill,
  type CheckResult,
} from '../lib/answer-check.ts';
import {
  initialDisclosureState,
  reduceDisclosure,
  type DisclosureEvent,
  type DisclosureState,
} from '../lib/disclosure.ts';
import {
  DEFAULT_HELP_SETTINGS,
  loadHelpSettings,
  type HelpSettings,
} from '../lib/help-settings.ts';
import {
  emptyChecklistProgress,
  isChecklistItemDone,
  loadChecklistProgress,
  saveChecklistProgress,
  setChecklistItemDone,
  type ChecklistProgressDocument,
} from '../lib/checklist-progress.ts';
import { exerciseHeading } from '../lib/exercise-sections.ts';
import { probeAudio } from '../lib/audio-availability.ts';
import {
  canPeekDictation,
  diffSentenceSelection,
  expectedSentenceTokenOrder,
  summarizeLessonChecklist,
  type LessonViewAudio,
  type LessonViewTextItem,
} from '../lib/lesson-view.ts';

const HOLD_KEY = '?';

interface ExerciseItem {
  id: string;
  prompt: string;
  tokens?: string[];
  answer: string;
  accepted: string[];
  answerPinyin?: string;
  answerSpanish?: string;
  explanation?: string;
  spotCheck?: boolean | 'verified' | 'unverified' | 'pending';
}

interface Exercise {
  id: string;
  type: string;
  instruction?: { zh: string; en: string };
  items: ExerciseItem[];
}

interface ExerciseLesson {
  id: string;
  title?: string;
  number?: number;
  exercises?: Exercise[];
  text?: LessonViewTextItem[];
  audio?: LessonViewAudio[];
}

interface HelpLine {
  label: string;
  value: string;
}

interface ItemUi {
  element: HTMLElement;
  helpEl: HTMLElement;
  button: HTMLButtonElement | null;
  item: ExerciseItem;
  extraHelp: HelpLine[];
  state: DisclosureState;
  result: CheckResult | null;
  clearResult: () => void;
  pinned: boolean;
}

const lessonModules = import.meta.glob('../generated/lessons/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const LESSONS_BY_ID = new Map<string, ExerciseLesson>();
for (const raw of Object.values(lessonModules)) {
  const lesson = raw as ExerciseLesson;
  LESSONS_BY_ID.set(lesson.id, lesson);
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

function readSettings(): HelpSettings {
  try {
    return loadHelpSettings(localStorage);
  } catch {
    return DEFAULT_HELP_SETTINGS;
  }
}

function spotCheckLabel(item: ExerciseItem): string | null {
  if (item.spotCheck === 'unverified' || item.spotCheck === false) {
    return '未核对';
  }
  if (item.spotCheck === 'pending') return '待核对';
  return null;
}

function buildHelpLines(
  item: ExerciseItem,
  result: CheckResult | null,
  extraHelp: HelpLine[] = [],
): HelpLine[] {
  const lines: HelpLine[] = [...extraHelp, { label: '答案', value: item.answer }];
  if (item.answerPinyin) {
    lines.push({ label: '拼音', value: item.answerPinyin });
  }
  if (item.answerSpanish) {
    lines.push({ label: '西语', value: item.answerSpanish });
  }
  if (item.explanation) {
    lines.push({ label: '说明', value: item.explanation });
  }
  if (result && !result.correct && result.note && result.note !== 'empty-answer') {
    lines.push({ label: '提示', value: result.note });
  }
  return lines.filter((line) => line.value.length > 0);
}

function resetDropFeedback(itemEl: HTMLElement): void {
  const feedback = itemEl.querySelector<HTMLElement>('.ex-feedback');
  if (feedback) {
    feedback.hidden = true;
    const status = feedback.querySelector<HTMLElement>('.ex-status');
    if (status) {
      status.textContent = '';
      status.className = 'status-line ex-status';
    }
    const diff = feedback.querySelector<HTMLElement>('.ex-diff');
    if (diff) diff.replaceChildren();
    const answer = feedback.querySelector<HTMLElement>('.ex-answer');
    if (answer) answer.textContent = '';
    const rule = feedback.querySelector<HTMLElement>('.ex-rule');
    if (rule) rule.textContent = '';
  }
  const status = itemEl.querySelector<HTMLElement>('.exercise-status');
  if (status) {
    status.textContent = '';
    status.className = 'exercise-status ex-status';
  }
}

function initExercises(root: HTMLElement, lesson: ExerciseLesson): () => void {
  const settings = readSettings();
  const abort = new AbortController();
  const { signal } = abort;
  const list = root.querySelector<HTMLElement>('#exercise-list');
  if (!list) return () => {};

  let checklist: ChecklistProgressDocument = emptyChecklistProgress();
  try {
    checklist = loadChecklistProgress(localStorage);
  } catch {
    checklist = emptyChecklistProgress();
  }

  const checklistCountEl = root.querySelector<HTMLElement>('#ex-checklist-count');
  function updateChecklistCount(): void {
    if (!checklistCountEl) return;
    const summary = summarizeLessonChecklist(
      { exercises: lesson.exercises ?? [] },
      checklist,
    );
    checklistCountEl.textContent = `清单 ${summary.done}/${summary.total} 完成`;
    checklistCountEl.classList.toggle('ex-complete-count', summary.complete);
  }

  const uiByElement = new Map<HTMLElement, ItemUi>();
  const uiList: ItemUi[] = [];
  let active: ItemUi | null = null;
  let timer: number | null = null;

  function clearTimer(): void {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  }

  function isVisible(ui: ItemUi): boolean {
    return ui.pinned || (active === ui && ui.state.helpVisible);
  }

  function clearHelp(ui: ItemUi): void {
    ui.helpEl.replaceChildren();
    ui.helpEl.hidden = true;
  }

  function renderHelp(ui: ItemUi): void {
    const lines = buildHelpLines(ui.item, ui.result, ui.extraHelp);
    const nodes = lines.map((line) => {
      const p = document.createElement('p');
      const label = document.createElement('span');
      label.className = 'muted';
      label.textContent = `${line.label} `;
      const value = document.createElement('span');
      value.className = 'ex-help-value';
      value.textContent = line.value;
      p.append(label, value);
      return p;
    });
    ui.helpEl.replaceChildren(...nodes);
    ui.helpEl.hidden = nodes.length === 0;
  }

  function syncUi(ui: ItemUi): void {
    const visible = isVisible(ui);
    if (visible) {
      renderHelp(ui);
    } else {
      clearHelp(ui);
    }
    if (ui.button) {
      ui.button.setAttribute('aria-expanded', String(visible));
    }
  }

  function sync(): void {
    clearTimer();
    if (!active) return;
    if (active.state.phase === 'hover-pending' && active.state.pendingUntil !== null) {
      const remaining = Math.max(0, active.state.pendingUntil - Date.now());
      timer = window.setTimeout(() => {
        timer = null;
        if (active) {
          dispatch(active, { type: 'tick', at: Date.now() });
        }
      }, remaining);
    }
    syncUi(active);
  }

  function dispatch(ui: ItemUi, event: DisclosureEvent): void {
    ui.state = reduceDisclosure(ui.state, event, {
      hoverThresholdMs: settings.hoverThresholdMs,
    });
    if (active === ui) {
      sync();
    } else {
      syncUi(ui);
    }
  }

  function activate(ui: ItemUi): void {
    if (active && active !== ui && !active.pinned) clearHelp(active);
    active = ui;
    ui.state = initialDisclosureState();
    sync();
  }

  function attachDisclosure(ui: ItemUi): void {
    const { element, button } = ui;

    if (button) {
      button.addEventListener(
        'click',
        (event) => {
          event.preventDefault();
          event.stopPropagation();
          ui.pinned = !ui.pinned;
          if (ui.pinned) {
            if (active && active !== ui && !active.pinned) clearHelp(active);
            active = ui;
            ui.state = initialDisclosureState();
          } else if (active === ui) {
            ui.state = initialDisclosureState();
          }
          sync();
        },
        { signal },
      );
    }

    element.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch' || ui.pinned) return;
        activate(ui);
        dispatch(ui, { type: 'pointer-enter', at: Date.now() });
      },
      { signal },
    );

    element.addEventListener(
      'pointerleave',
      (event) => {
        if (event.pointerType === 'touch' || ui.pinned) return;
        if (active !== ui) return;
        dispatch(ui, { type: 'pointer-leave', at: Date.now() });
        if (!element.contains(document.activeElement)) {
          active = null;
        }
        syncUi(ui);
      },
      { signal },
    );

    element.addEventListener(
      'pointerdown',
      (event) => {
        if (event.pointerType !== 'touch' || ui.pinned) return;
        activate(ui);
        dispatch(ui, { type: 'touch-start', at: Date.now() });
      },
      { signal },
    );

    const endTouch = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch' || ui.pinned) return;
      if (active !== ui) return;
      dispatch(ui, { type: 'touch-end', at: Date.now() });
    };
    element.addEventListener('pointerup', endTouch, { signal });
    element.addEventListener('pointercancel', endTouch, { signal });

    element.addEventListener(
      'focusin',
      () => {
        if (active === ui || ui.pinned) return;
        activate(ui);
      },
      { signal },
    );

    element.addEventListener(
      'focusout',
      (event) => {
        if (active !== ui || ui.pinned) return;
        const next = event.relatedTarget;
        if (next instanceof Node && element.contains(next)) return;
        dispatch(ui, { type: 'pointer-leave', at: Date.now() });
        active = null;
        syncUi(ui);
      },
      { signal },
    );
  }

  function makeItemUi(
    element: HTMLElement,
    item: ExerciseItem,
    helpEl: HTMLElement,
    helpButton: HTMLButtonElement | null,
    clearResult: () => void,
    extraHelp: HelpLine[] = [],
  ): ItemUi {
    const ui: ItemUi = {
      element,
      helpEl,
      button: helpButton,
      item,
      extraHelp,
      state: initialDisclosureState(),
      result: null,
      clearResult,
      pinned: false,
    };
    uiByElement.set(element, ui);
    uiList.push(ui);
    attachDisclosure(ui);
    return ui;
  }

  function renderSentenceBuild(
    item: ExerciseItem,
    itemEl: HTMLElement,
    uiRef: { ui: ItemUi | null },
  ): void {
    const tokens = item.tokens ?? [];
    const selection: number[] = [];

    const selectedEl = document.createElement('div');
    selectedEl.className = 'sentence-selection ex-selection';
    selectedEl.setAttribute('aria-live', 'polite');
    selectedEl.setAttribute('aria-label', '已选词语');

    const bank = document.createElement('div');
    bank.className = 'token-bank ex-token-bank';
    bank.setAttribute('aria-label', '词语库');
    const bankButtons: HTMLButtonElement[] = [];
    tokens.forEach((token, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'token-button ex-tile';
      button.textContent = token;
      button.addEventListener(
        'click',
        () => {
          input.value = '';
          selection.push(index);
          uiRef.ui?.clearResult();
          update();
        },
        { signal },
      );
      bankButtons.push(button);
      bank.append(button);
    });

    const controls = document.createElement('div');
    controls.className = 'ex-actions';
    const undoButton = document.createElement('button');
    undoButton.type = 'button';
    undoButton.className = 'btn small ex-undo';
    undoButton.textContent = '撤销';
    undoButton.addEventListener(
      'click',
      () => {
        selection.pop();
        uiRef.ui?.clearResult();
        update();
      },
      { signal },
    );
    const clearButton = document.createElement('button');
    clearButton.type = 'button';
    clearButton.className = 'btn small';
    clearButton.textContent = '清空';
    clearButton.addEventListener(
      'click',
      () => {
        selection.length = 0;
        input.value = '';
        uiRef.ui?.clearResult();
        update();
      },
      { signal },
    );
    const submit = document.createElement('button');
    submit.type = 'button';
    submit.className = 'btn primary small';
    submit.textContent = '检查';
    controls.append(undoButton, clearButton, submit);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input exercise-input ex-input';
    input.setAttribute('aria-label', '或直接输入句子');
    input.placeholder = '或直接输入句子';
    input.autocomplete = 'off';
    input.addEventListener(
      'input',
      () => {
        uiRef.ui?.clearResult();
        update();
      },
      { signal },
    );

    const feedback = document.createElement('div');
    feedback.className = 'ex-feedback';
    feedback.hidden = true;
    feedback.setAttribute('aria-live', 'polite');
    const status = document.createElement('p');
    status.className = 'status-line ex-status';
    status.setAttribute('role', 'status');
    const diff = document.createElement('div');
    diff.className = 'diff-tokens ex-diff';
    const answer = document.createElement('p');
    answer.className = 'ex-answer';
    const rule = document.createElement('p');
    rule.className = 'ex-rule';
    feedback.append(status, diff, answer, rule);

    function update(): void {
      selectedEl.replaceChildren();
      if (selection.length === 0) {
        const placeholder = document.createElement('span');
        placeholder.className = 'muted';
        placeholder.textContent = '点下面的词组成句子';
        selectedEl.append(placeholder);
      } else {
        selection.forEach((index, position) => {
          const token = tokens[index] ?? '';
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'token selected ex-selected-tile';
          chip.textContent = token;
          chip.setAttribute('aria-label', `移回词语库：${token}`);
          chip.addEventListener(
            'click',
            () => {
              selection.splice(position, 1);
              input.value = '';
              uiRef.ui?.clearResult();
              update();
            },
            { signal },
          );
          selectedEl.append(chip);
        });
      }
      bankButtons.forEach((button, index) => {
        button.disabled = selection.includes(index);
      });
      undoButton.disabled = selection.length === 0;
      clearButton.disabled = selection.length === 0 && input.value.trim().length === 0;
      submit.disabled = selection.length === 0 && input.value.trim().length === 0;
    }

    submit.addEventListener(
      'click',
      () => {
        const ui = uiRef.ui;
        if (submit.disabled || !ui) return;
        const typed = input.value.trim();
        const selectedTokens = selection.map((index) => tokens[index] ?? '');
        const result = typed.length > 0
          ? checkSentenceBuild(item, [typed])
          : checkSentenceBuild(item, selectedTokens);
        ui.result = result;
        feedback.hidden = false;
        diff.replaceChildren();
        answer.textContent = '';
        status.className = `status-line ex-status ${result.correct ? 'correct' : 'wrong'}`;

        if (typed.length === 0) {
          const expectedOrder = expectedSentenceTokenOrder(
            tokens,
            item.answer,
            item.accepted,
          );
          for (const tokenDiff of diffSentenceSelection(selectedTokens, expectedOrder)) {
            const chip = document.createElement('span');
            chip.className = `tok ${tokenDiff.ok ? 'ok' : 'bad'}`;
            chip.textContent = `${tokenDiff.ok ? '✓' : '✕'} ${tokenDiff.token}`;
            diff.append(chip);
          }
        }

        if (result.correct) {
          status.textContent = `✓ 正确：${result.expected ?? item.answer}`;
        } else {
          const note = result.note ?? '';
          if (note.includes('missing-tokens') || note.includes('extra-tokens')) {
            status.textContent = '✕ 还不完整：对照差异与规则';
          } else if (note.includes('wrong-order')) {
            status.textContent = '✕ 顺序不一致：对照差异与规则';
          } else {
            status.textContent = '✕ 不正确：对照差异与规则';
          }
          answer.textContent = `答案：${result.expected ?? item.answer}`;
        }
        rule.textContent = item.explanation
          ? `规则：${item.explanation}`
          : '规则：对照答案检查词序。';
        if (isVisible(ui)) renderHelp(ui);
      },
      { signal },
    );

    itemEl.append(selectedEl, bank, controls, input, feedback);
    update();
  }

  function renderTypedFill(
    item: ExerciseItem,
    itemEl: HTMLElement,
    uiRef: { ui: ItemUi | null },
  ): void {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input exercise-input ex-input';
    input.setAttribute('aria-label', '答案');
    input.placeholder = '输入汉字或拼音';
    input.autocomplete = 'off';
    input.spellcheck = false;

    const submit = document.createElement('button');
    submit.type = 'button';
    submit.className = 'btn primary small';
    submit.textContent = '检查';

    const status = document.createElement('p');
    status.className = 'exercise-status ex-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    function update(): void {
      submit.disabled = input.value.trim().length === 0;
    }

    input.addEventListener(
      'input',
      () => {
        uiRef.ui?.clearResult();
        update();
      },
      { signal },
    );

    submit.addEventListener(
      'click',
      () => {
        const ui = uiRef.ui;
        if (submit.disabled || !ui) return;
        const result = checkTypedFill(item, input.value);
        ui.result = result;
        status.textContent = result.correct ? '✓ 对' : '✕ 错';
        status.className = `exercise-status ex-status ${result.correct ? 'correct' : 'wrong'}`;
        if (isVisible(ui)) renderHelp(ui);
      },
      { signal },
    );

    itemEl.append(input, submit, status);
    update();
  }

  function renderChecklist(
    itemEl: HTMLElement,
    item: ExerciseItem,
    done: boolean,
    onToggle: (done: boolean) => void,
  ): void {
    const wrapper = document.createElement('label');
    wrapper.className = 'checklist-toggle ex-check';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = done;
    const content = document.createElement('span');
    content.className = 'ex-check-text';
    const label = document.createElement('span');
    label.textContent = '完成';
    const state = document.createElement('span');
    state.className = 'ex-check-state';

    function applyState(value: boolean): void {
      checkbox.checked = value;
      itemEl.classList.toggle('done', value);
      state.textContent = value ? '✓ 已完成' : '○ 未完成';
    }

    checkbox.addEventListener(
      'change',
      () => {
        onToggle(checkbox.checked);
        applyState(checkbox.checked);
      },
      { signal },
    );
    content.append(label, state);
    wrapper.append(checkbox, content);
    applyState(done);
    itemEl.append(wrapper);
  }

  const sectionByExerciseId = new Map<string, HTMLElement>();
  for (const sectionEl of list.querySelectorAll<HTMLElement>(
    'section[data-exercise-id]',
  )) {
    const id = sectionEl.dataset.exerciseId;
    if (id) sectionByExerciseId.set(id, sectionEl);
  }

  for (const exercise of lesson.exercises ?? []) {
    let section = sectionByExerciseId.get(exercise.id);
    if (!section) {
      section = document.createElement('section');
      section.className = 'exercise-section ex-block';
      section.dataset.exerciseId = exercise.id;

      const heading = document.createElement('h3');
      heading.textContent = exerciseHeading(exercise);
      section.append(heading);

      if (exercise.instruction?.zh) {
        const instruction = document.createElement('p');
        instruction.className = 'muted exercise-instruction ex-instruction';
        instruction.textContent = exercise.instruction.zh;
        section.append(instruction);
      }

      list.append(section);
    }

    const extraHelp: HelpLine[] = [];
    if (exercise.type === 'checklist' && exercise.instruction?.en) {
      extraHelp.push({ label: '指令', value: exercise.instruction.en });
    }

    for (const item of exercise.items) {
      const itemEl = document.createElement('article');
      itemEl.className = 'exercise-item card ex-item';
      itemEl.dataset.itemId = item.id;

      const head = document.createElement('div');
      head.className = 'exercise-item-head ex-item-head';
      const prompt = document.createElement('p');
      prompt.className = 'exercise-prompt ex-prompt';
      if (exercise.type === 'checklist') prompt.classList.add('checklist-prompt');
      prompt.textContent = exercise.type === 'sentence-build' ? '排列词序' : item.prompt;
      head.append(prompt);

      const marker = spotCheckLabel(item);
      if (marker) {
        const badge = document.createElement('span');
        badge.className = 'spot-check';
        badge.textContent = marker;
        head.append(badge);
      }

      const helpButton = document.createElement('button');
      helpButton.type = 'button';
      helpButton.className = 'help-btn ex-help-btn';
      helpButton.textContent = '?';
      helpButton.setAttribute('aria-label', '查看提示与答案');
      helpButton.setAttribute('aria-expanded', 'false');
      helpButton.setAttribute('aria-controls', `ex-help-${item.id}`);
      head.append(helpButton);
      itemEl.append(head);

      const hint = document.createElement('p');
      hint.className = 'muted help-hint ex-hint-line';
      hint.textContent = '点「?」或悬停/长按查看提示与答案';

      const helpEl = document.createElement('div');
      helpEl.className = 'help exercise-help ex-help';
      helpEl.id = `ex-help-${item.id}`;
      helpEl.hidden = true;

      const uiRef: { ui: ItemUi | null } = { ui: null };
      if (exercise.type === 'sentence-build') {
        renderSentenceBuild(item, itemEl, uiRef);
      } else if (exercise.type === 'typed-fill') {
        renderTypedFill(item, itemEl, uiRef);
      } else {
        renderChecklist(itemEl, item, isChecklistItemDone(checklist, item.id), (done) => {
          checklist = setChecklistItemDone(checklist, item.id, done);
          try {
            checklist = saveChecklistProgress(localStorage, checklist);
          } catch {
            // Keep the in-memory tick state when storage is unavailable.
          }
          updateChecklistCount();
        });
      }
      itemEl.append(hint, helpEl);

      const clearResult = (): void => {
        const ui = uiRef.ui;
        if (ui) ui.result = null;
        resetDropFeedback(itemEl);
        if (ui && isVisible(ui)) renderHelp(ui);
      };
      uiRef.ui = makeItemUi(itemEl, item, helpEl, helpButton, clearResult, extraHelp);

      section.append(itemEl);
    }
  }
  updateChecklistCount();

  function initDictation(): void {
    const dictationEl = root.querySelector<HTMLElement>('#ex-dictation');
    if (!dictationEl) return;
    const item = (lesson.text ?? []).find(
      (entry) => entry.id === dictationEl.dataset.dictationId,
    );
    if (!item) return;
    const audioRef = dictationEl.dataset.audioRef ?? item.audioRef ?? '';
    if (!audioRef) return;

    const playButton = dictationEl.querySelector<HTMLButtonElement>('#ex-dictation-play');
    const statusEl = dictationEl.querySelector<HTMLElement>('#ex-dictation-status');
    const speedButton = dictationEl.querySelector<HTMLButtonElement>('#ex-dictation-speed');
    const input = dictationEl.querySelector<HTMLInputElement>('#ex-dictation-input');
    const submitButton = dictationEl.querySelector<HTMLButtonElement>('#ex-dictation-submit');
    const skipButton = dictationEl.querySelector<HTMLButtonElement>('#ex-dictation-skip');
    const peekButton = dictationEl.querySelector<HTMLButtonElement>('#ex-dictation-peek');
    const peekStatus = dictationEl.querySelector<HTMLElement>('#ex-dictation-peek-status');
    const transcript = dictationEl.querySelector<HTMLElement>('#ex-dictation-transcript');
    const feedback = dictationEl.querySelector<HTMLElement>('#ex-dictation-feedback');
    const feedbackStatus = dictationEl.querySelector<HTMLElement>(
      '#ex-dictation-feedback-status',
    );
    const feedbackRule = dictationEl.querySelector<HTMLElement>(
      '#ex-dictation-feedback-rule',
    );
    if (
      !playButton ||
      !statusEl ||
      !speedButton ||
      !input ||
      !submitButton ||
      !skipButton ||
      !peekButton ||
      !peekStatus ||
      !transcript ||
      !feedback ||
      !feedbackStatus ||
      !feedbackRule
    ) {
      return;
    }

    transcript.replaceChildren();
    const transcriptHanzi = document.createElement('span');
    transcriptHanzi.className = 'ex-transcript-hanzi';
    transcriptHanzi.lang = 'zh-CN';
    transcriptHanzi.textContent = item.hanzi;
    transcript.append(transcriptHanzi);
    if (item.pinyin) {
      const transcriptPinyin = document.createElement('span');
      transcriptPinyin.className = 'ex-transcript-pinyin';
      transcriptPinyin.textContent = item.pinyin;
      transcript.append(transcriptPinyin);
    }

    let attempted = false;
    let skipped = false;
    let revealed = false;
    let playing = false;
    let replays = 0;
    let speed = 1;
    let activeAudio: HTMLAudioElement | null = null;
    let disposed = false;
    const url = `/audio/${encodeURIComponent(audioRef)}`;

    function updateReplayStatus(): void {
      statusEl.textContent = `已播 ${replays} 次`;
    }

    function renderDictationState(): void {
      const peekAllowed = canPeekDictation({ attempted, skipped });
      peekButton.disabled = !peekAllowed || revealed;
      peekButton.textContent = revealed
        ? '原文已显示'
        : peekAllowed
          ? '看一眼原文'
          : '看一眼原文（先尝试或跳过）';
      peekButton.setAttribute('aria-expanded', String(revealed));
      peekStatus.textContent = revealed
        ? '已看原文'
        : peekAllowed
          ? '已提交或跳过，可以看一眼'
          : '原文已遮住';
      transcript.classList.toggle('masked', !revealed);
      transcript.setAttribute('aria-hidden', String(!revealed));
      skipButton.disabled = attempted || skipped;
      skipButton.textContent = skipped ? '已跳过' : '跳过，先看原文';
    }

    function markUnavailable(): void {
      playing = false;
      activeAudio = null;
      playButton.textContent = '▶ 播放录音';
      statusEl.textContent = '音频不可用';
      statusEl.classList.add('audio-unavailable');
      playButton.disabled = true;
    }

    playButton.addEventListener(
      'click',
      () => {
        if (playing) return;
        playing = true;
        replays += 1;
        playButton.textContent = '播放中…';
        statusEl.textContent = `播放中… · 已播 ${replays} 次`;
        const audio = new Audio(url);
        activeAudio = audio;
        audio.playbackRate = speed;
        audio.addEventListener('ended', () => {
          if (disposed) return;
          playing = false;
          activeAudio = null;
          playButton.textContent = '▶ 再播一次';
          updateReplayStatus();
        });
        audio.addEventListener('error', () => {
          if (!disposed) markUnavailable();
        });
        const playback = audio.play();
        if (playback) {
          playback.catch(() => {
            if (!disposed) markUnavailable();
          });
        }
      },
      { signal },
    );

    speedButton.addEventListener(
      'click',
      () => {
        speed = speed === 1 ? 0.8 : 1;
        speedButton.textContent = speed === 0.8 ? '0.8×' : '1×';
        speedButton.setAttribute('aria-pressed', String(speed === 0.8));
        if (activeAudio) activeAudio.playbackRate = speed;
      },
      { signal },
    );

    submitButton.addEventListener(
      'click',
      () => {
        const raw = input.value.trim();
        if (raw.length === 0) {
          feedback.hidden = false;
          feedbackStatus.className = 'status-line ex-status neutral';
          feedbackStatus.textContent = '↷ 先写下你听到的内容，再提交。';
          feedbackRule.textContent = '可以写汉字或拼音；提交一次或跳过后才能看一眼原文。';
          input.focus();
          return;
        }
        attempted = true;
        const result = checkTypedFill(
          {
            answer: item.hanzi,
            accepted: [item.hanzi],
            answerPinyin: item.pinyin,
          },
          raw,
        );
        feedback.hidden = false;
        feedbackStatus.className = `status-line ex-status ${result.correct ? 'correct' : 'wrong'}`;
        feedbackStatus.textContent = result.correct
          ? `✓ 听写吻合：${item.hanzi}`
          : '✕ 不一致：可看一眼原文并对照拼音。';
        feedbackRule.textContent = '规则：先听后写，提交或跳过后再核对原文。';
        renderDictationState();
      },
      { signal },
    );

    input.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          submitButton.click();
        }
      },
      { signal },
    );

    skipButton.addEventListener(
      'click',
      () => {
        if (attempted || skipped) return;
        skipped = true;
        feedback.hidden = false;
        feedbackStatus.className = 'status-line ex-status neutral';
        feedbackStatus.textContent = '↷ 已跳过；可以看一眼原文。';
        feedbackRule.textContent = '提交或跳过后再核对原文。';
        renderDictationState();
      },
      { signal },
    );

    peekButton.addEventListener(
      'click',
      () => {
        if (!canPeekDictation({ attempted, skipped })) return;
        revealed = true;
        renderDictationState();
      },
      { signal },
    );

    renderDictationState();
    updateReplayStatus();
    void probeAudio(url).then((available) => {
      if (!disposed && !available) markUnavailable();
    });

    signal.addEventListener('abort', () => {
      disposed = true;
      if (activeAudio) {
        activeAudio.pause();
        activeAudio = null;
      }
    });
  }

  initDictation();

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key !== HOLD_KEY || isEditableTarget(event.target)) return;
    if (!active) {
      const focused = document.activeElement instanceof HTMLElement
        ? document.activeElement.closest<HTMLElement>('.exercise-item')
        : null;
      const ui = focused ? uiByElement.get(focused) : null;
      if (ui) activate(ui);
    }
    if (!active) return;
    event.preventDefault();
    dispatch(active, { type: 'key-down', at: Date.now() });
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (event.key !== HOLD_KEY || isEditableTarget(event.target)) return;
    if (!active) return;
    dispatch(active, { type: 'key-up', at: Date.now() });
  }

  document.addEventListener('keydown', handleKeyDown, { signal });
  document.addEventListener('keyup', handleKeyUp, { signal });

  return () => {
    clearTimer();
    abort.abort();
    for (const ui of uiList) clearHelp(ui);
    active = null;
  };
}

let cleanup: (() => void) | null = null;

function setupExercises(): void {
  const root = document.getElementById('exercise-island');
  if (!root) {
    cleanup?.();
    cleanup = null;
    return;
  }
  if (cleanup && root.dataset.exerciseReady === 'true') return;
  cleanup?.();
  cleanup = null;

  const lessonId = root.dataset.lessonId;
  const lesson = lessonId ? LESSONS_BY_ID.get(lessonId) : undefined;
  if (!lesson) return;

  root.dataset.exerciseReady = 'true';
  cleanup = initExercises(root, lesson);
}

document.addEventListener('astro:page-load', setupExercises);
document.addEventListener('astro:before-swap', () => {
  cleanup?.();
  cleanup = null;
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupExercises, { once: true });
} else {
  setupExercises();
}
