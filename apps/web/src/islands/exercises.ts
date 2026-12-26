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
  exercises: Exercise[];
}

interface HelpLine {
  label: string;
  value: string;
}

interface ItemUi {
  element: HTMLElement;
  helpEl: HTMLElement;
  item: ExerciseItem;
  extraHelp: HelpLine[];
  state: DisclosureState;
  result: CheckResult | null;
  clearResult: () => void;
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

function initExercises(root: HTMLElement, lesson: ExerciseLesson): () => void {
  const settings = readSettings();
  const list = root.querySelector<HTMLElement>('#exercise-list');
  if (!list) return () => {};

  let checklist: ChecklistProgressDocument = emptyChecklistProgress();
  try {
    checklist = loadChecklistProgress(localStorage);
  } catch {
    checklist = emptyChecklistProgress();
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
      value.textContent = line.value;
      p.append(label, value);
      return p;
    });
    ui.helpEl.replaceChildren(...nodes);
    ui.helpEl.hidden = nodes.length === 0;
  }

  function syncUi(ui: ItemUi): void {
    if (ui.state.helpVisible) {
      renderHelp(ui);
    } else {
      clearHelp(ui);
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
    if (active && active !== ui) clearHelp(active);
    active = ui;
    ui.state = initialDisclosureState();
    sync();
  }

  function attachDisclosure(ui: ItemUi): void {
    const { element } = ui;

    element.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      activate(ui);
      dispatch(ui, { type: 'pointer-enter', at: Date.now() });
    });

    element.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'touch') return;
      if (active !== ui) return;
      dispatch(ui, { type: 'pointer-leave', at: Date.now() });
      if (!element.contains(document.activeElement)) {
        active = null;
      }
    });

    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch') return;
      activate(ui);
      dispatch(ui, { type: 'touch-start', at: Date.now() });
    });

    const endTouch = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch') return;
      if (active !== ui) return;
      dispatch(ui, { type: 'touch-end', at: Date.now() });
    };
    element.addEventListener('pointerup', endTouch);
    element.addEventListener('pointercancel', endTouch);

    element.addEventListener('focusin', () => {
      if (active === ui) return;
      activate(ui);
    });

    element.addEventListener('focusout', (event) => {
      if (active !== ui) return;
      const next = event.relatedTarget;
      if (next instanceof Node && element.contains(next)) return;
      dispatch(ui, { type: 'pointer-leave', at: Date.now() });
      active = null;
    });
  }

  function makeItemUi(
    element: HTMLElement,
    item: ExerciseItem,
    helpEl: HTMLElement,
    clearResult: () => void,
    extraHelp: HelpLine[] = [],
  ): ItemUi {
    const ui: ItemUi = {
      element,
      helpEl,
      item,
      extraHelp,
      state: initialDisclosureState(),
      result: null,
      clearResult,
    };
    uiByElement.set(element, ui);
    uiList.push(ui);
    attachDisclosure(ui);
    return ui;
  }

  function renderSentenceBuild(item: ExerciseItem, itemEl: HTMLElement, uiRef: { ui: ItemUi | null }): void {
    const tokens = item.tokens ?? [];
    const selection: number[] = [];

    const selectedEl = document.createElement('div');
    selectedEl.className = 'sentence-selection';
    selectedEl.setAttribute('aria-live', 'polite');

    const bank = document.createElement('div');
    bank.className = 'token-bank';
    const bankButtons: HTMLButtonElement[] = [];
    tokens.forEach((token, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'token-button';
      button.textContent = token;
      button.addEventListener('click', () => {
        input.value = '';
        selection.push(index);
        uiRef.ui?.clearResult();
        update();
      });
      bankButtons.push(button);
      bank.append(button);
    });

    const controls = document.createElement('div');
    controls.className = 'button-row exercise-controls';
    const undoButton = document.createElement('button');
    undoButton.type = 'button';
    undoButton.textContent = '撤销';
    undoButton.addEventListener('click', () => {
      selection.pop();
      uiRef.ui?.clearResult();
      update();
    });
    const clearButton = document.createElement('button');
    clearButton.type = 'button';
    clearButton.textContent = '清空';
    clearButton.addEventListener('click', () => {
      selection.length = 0;
      input.value = '';
      uiRef.ui?.clearResult();
      update();
    });
    controls.append(undoButton, clearButton);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input exercise-input';
    input.setAttribute('aria-label', '或直接输入句子');
    input.placeholder = '或直接输入句子';
    input.autocomplete = 'off';
    input.addEventListener('input', () => {
      uiRef.ui?.clearResult();
      update();
    });

    const submit = document.createElement('button');
    submit.type = 'button';
    submit.className = 'primary';
    submit.textContent = '检查';

    const status = document.createElement('p');
    status.className = 'exercise-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    function update(): void {
      selectedEl.replaceChildren();
      if (selection.length === 0) {
        const placeholder = document.createElement('span');
        placeholder.className = 'muted';
        placeholder.textContent = '点下面的词组成句子';
        selectedEl.append(placeholder);
      } else {
        for (const index of selection) {
          const chip = document.createElement('span');
          chip.className = 'token selected';
          chip.textContent = tokens[index] ?? '';
          selectedEl.append(chip);
        }
      }
      bankButtons.forEach((button, index) => {
        button.disabled = selection.includes(index);
      });
      undoButton.disabled = selection.length === 0;
      clearButton.disabled = selection.length === 0 && input.value.trim().length === 0;
      submit.disabled = selection.length === 0 && input.value.trim().length === 0;
    }

    submit.addEventListener('click', () => {
      const ui = uiRef.ui;
      if (submit.disabled || !ui) return;
      const typed = input.value.trim();
      const result = typed.length > 0
        ? checkSentenceBuild(item, [typed])
        : checkSentenceBuild(item, selection.map((index) => tokens[index] ?? ''));
      ui.result = result;
      status.textContent = result.correct ? '对' : '错';
      status.className = `exercise-status ${result.correct ? 'correct' : 'wrong'}`;
      if (ui.state.helpVisible) renderHelp(ui);
    });

    itemEl.append(selectedEl, bank, controls, input, submit, status);
    update();
  }

  function renderTypedFill(item: ExerciseItem, itemEl: HTMLElement, uiRef: { ui: ItemUi | null }): void {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input exercise-input';
    input.setAttribute('aria-label', '答案');
    input.placeholder = '输入汉字或拼音';
    input.autocomplete = 'off';
    input.spellcheck = false;

    const submit = document.createElement('button');
    submit.type = 'button';
    submit.className = 'primary';
    submit.textContent = '检查';

    const status = document.createElement('p');
    status.className = 'exercise-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    function update(): void {
      submit.disabled = input.value.trim().length === 0;
    }

    input.addEventListener('input', () => {
      uiRef.ui?.clearResult();
      update();
    });

    submit.addEventListener('click', () => {
      const ui = uiRef.ui;
      if (submit.disabled || !ui) return;
      const result = checkTypedFill(item, input.value);
      ui.result = result;
      status.textContent = result.correct ? '对' : '错';
      status.className = `exercise-status ${result.correct ? 'correct' : 'wrong'}`;
      if (ui.state.helpVisible) renderHelp(ui);
    });

    itemEl.append(input, submit, status);
    update();
  }

  function renderChecklist(
    itemEl: HTMLElement,
    done: boolean,
    onToggle: (done: boolean) => void,
  ): void {
    const wrapper = document.createElement('label');
    wrapper.className = 'checklist-toggle';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = done;
    checkbox.addEventListener('change', () => {
      onToggle(checkbox.checked);
    });
    const text = document.createElement('span');
    text.textContent = '完成';
    wrapper.append(checkbox, text);
    itemEl.append(wrapper);
    itemEl.classList.toggle('done', done);
  }

  const sectionByExerciseId = new Map<string, HTMLElement>();
  for (const sectionEl of list.querySelectorAll<HTMLElement>(
    'section.exercise-section[data-exercise-id]',
  )) {
    const id = sectionEl.dataset.exerciseId;
    if (id) sectionByExerciseId.set(id, sectionEl);
  }

  for (const exercise of lesson.exercises) {
    let section = sectionByExerciseId.get(exercise.id);
    if (!section) {
      section = document.createElement('section');
      section.className = 'exercise-section';
      section.dataset.exerciseId = exercise.id;

      const heading = document.createElement('h3');
      heading.textContent = exerciseHeading(exercise);
      section.append(heading);

      if (exercise.instruction?.zh) {
        const instruction = document.createElement('p');
        instruction.className = 'muted exercise-instruction';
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
      itemEl.className = 'exercise-item card';
      itemEl.dataset.itemId = item.id;

      const head = document.createElement('div');
      head.className = 'exercise-item-head';
      const prompt = document.createElement('p');
      prompt.className = 'exercise-prompt';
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
      itemEl.append(head);

      const hint = document.createElement('p');
      hint.className = 'muted help-hint';
      hint.textContent = '悬停或长按片刻，或按住 ? 键查看答案';

      const helpEl = document.createElement('div');
      helpEl.className = 'help exercise-help';
      helpEl.hidden = true;

      const uiRef: { ui: ItemUi | null } = { ui: null };
      if (exercise.type === 'sentence-build') {
        renderSentenceBuild(item, itemEl, uiRef);
      } else if (exercise.type === 'typed-fill') {
        renderTypedFill(item, itemEl, uiRef);
      } else {
        renderChecklist(itemEl, isChecklistItemDone(checklist, item.id), (done) => {
          checklist = setChecklistItemDone(checklist, item.id, done);
          try {
            checklist = saveChecklistProgress(localStorage, checklist);
          } catch {
            // Keep the in-memory tick state when storage is unavailable.
          }
          itemEl.classList.toggle('done', done);
        });
      }
      itemEl.append(hint, helpEl);

      const existingStatus = itemEl.querySelector<HTMLElement>('.exercise-status');
      const clearResult = (): void => {
        const ui = uiRef.ui;
        if (ui) ui.result = null;
        if (existingStatus) {
          existingStatus.textContent = '';
          existingStatus.className = 'exercise-status';
        }
        if (ui?.state.helpVisible) renderHelp(ui);
      };
      uiRef.ui = makeItemUi(itemEl, item, helpEl, clearResult, extraHelp);

      section.append(itemEl);
    }
  }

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

  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);

  return () => {
    clearTimer();
    for (const ui of uiList) clearHelp(ui);
    active = null;
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('keyup', handleKeyUp);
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
