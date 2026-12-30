import {
  buildLanguagePointHelp,
  buildVocabHelp,
  type BrowseHelpLine,
  type BrowseLanguagePoint,
  type BrowseLesson,
  type BrowseVocabItem,
} from '../lib/lesson-browse.ts';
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
  loadChecklistProgress,
  type ChecklistProgressDocument,
} from '../lib/checklist-progress.ts';
import {
  DEFAULT_PINYIN_MODE,
  buildPassageHelp,
  loadPinyinMode,
  parsePinyinMode,
  pinyinModeHint,
  pinyinRtText,
  savePinyinMode,
  shouldShowOfflineBadge,
  summarizeLessonChecklist,
  type LessonViewLesson,
  type PinyinMode,
} from '../lib/lesson-view.ts';

const HOLD_KEY = '?';

const lessonModules = import.meta.glob('../generated/lessons/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const LESSONS_BY_ID = new Map<string, LessonViewLesson>();
for (const raw of Object.values(lessonModules)) {
  const lesson = raw as LessonViewLesson;
  LESSONS_BY_ID.set(lesson.id, lesson);
}

interface BrowseItem {
  element: HTMLElement;
  helpEl: HTMLElement;
  button: HTMLButtonElement | null;
  lines: () => BrowseHelpLine[];
  state: DisclosureState;
  pinned: boolean;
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

function readChecklist(): ChecklistProgressDocument {
  try {
    return loadChecklistProgress(localStorage);
  } catch {
    return emptyChecklistProgress();
  }
}

function readPinyinMode(): PinyinMode {
  try {
    return loadPinyinMode(localStorage);
  } catch {
    return DEFAULT_PINYIN_MODE;
  }
}

function initBrowse(root: HTMLElement, lesson: BrowseLesson): () => void {
  const settings = readSettings();
  const abort = new AbortController();
  const { signal } = abort;
  const vocabById = new Map<string, BrowseVocabItem>(
    lesson.vocab.map((item) => [item.id, item]),
  );
  const pointById = new Map<string, BrowseLanguagePoint>(
    lesson.languagePoints.map((point) => [point.id, point]),
  );

  let active: BrowseItem | null = null;
  let timer: number | null = null;

  function clearTimer(): void {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  }

  function isVisible(item: BrowseItem): boolean {
    return item.pinned || (active === item && item.state.helpVisible);
  }

  function clearHelp(item: BrowseItem): void {
    item.helpEl.replaceChildren();
    item.helpEl.hidden = true;
  }

  function renderHelp(item: BrowseItem): void {
    const lines = item.lines();
    const nodes = lines.map((line) => {
      const p = document.createElement('p');
      const label = document.createElement('span');
      label.className = 'ls-help-label';
      label.textContent = `${line.label} `;
      const value = document.createElement('span');
      value.className = 'ls-help-value';
      value.textContent = line.value;
      p.append(label, value);
      return p;
    });
    item.helpEl.replaceChildren(...nodes);
    item.helpEl.hidden = nodes.length === 0;
  }

  function syncItem(item: BrowseItem): void {
    if (isVisible(item)) {
      if (item.helpEl.childElementCount === 0) renderHelp(item);
      item.helpEl.hidden = item.lines().length === 0;
    } else {
      clearHelp(item);
    }
    if (item.button) {
      item.button.setAttribute('aria-expanded', String(isVisible(item)));
    }
  }

  function syncActive(): void {
    clearTimer();
    if (!active) return;

    if (active.state.phase === 'hover-pending' && active.state.pendingUntil !== null) {
      const remaining = Math.max(0, active.state.pendingUntil - Date.now());
      timer = window.setTimeout(() => {
        timer = null;
        dispatch({ type: 'tick', at: Date.now() });
      }, remaining);
    }

    syncItem(active);
  }

  function dispatch(event: DisclosureEvent): void {
    if (!active) return;
    active.state = reduceDisclosure(active.state, event, {
      hoverThresholdMs: settings.hoverThresholdMs,
    });
    syncActive();
  }

  function makeItem(
    element: HTMLElement,
    lines: () => BrowseHelpLine[],
  ): BrowseItem | null {
    const helpEl = element.querySelector<HTMLElement>('.ls-row-help');
    if (!helpEl) return null;
    const button = element.querySelector<HTMLButtonElement>('.ls-help-btn');
    return {
      element,
      helpEl,
      button,
      lines,
      state: initialDisclosureState(),
      pinned: false,
    };
  }

  const items = new Map<HTMLElement, BrowseItem>();

  function activate(item: BrowseItem): void {
    if (active === item) return;
    if (active && !active.pinned) {
      active.state = initialDisclosureState();
      syncItem(active);
    }
    active = item;
    item.state = initialDisclosureState();
    syncItem(item);
  }

  function itemFromElement(element: HTMLElement): BrowseItem | null {
    return items.get(element) ?? null;
  }

  function attach(item: BrowseItem): void {
    const { element, button } = item;
    items.set(element, item);

    if (button) {
      button.addEventListener(
        'click',
        (event) => {
          event.preventDefault();
          event.stopPropagation();
          item.pinned = !item.pinned;
          if (item.pinned) {
            if (active && active !== item && !active.pinned) {
              active.state = initialDisclosureState();
              syncItem(active);
            }
            active = item;
            item.state = initialDisclosureState();
          } else if (active === item) {
            clearTimer();
            item.state = initialDisclosureState();
          }
          syncItem(item);
        },
        { signal },
      );
    }

    element.addEventListener(
      'pointerenter',
      (event) => {
        if (event.pointerType === 'touch' || item.pinned) return;
        activate(item);
        dispatch({ type: 'pointer-enter', at: Date.now() });
      },
      { signal },
    );

    element.addEventListener(
      'pointerleave',
      (event) => {
        if (event.pointerType === 'touch' || item.pinned) return;
        if (active !== item) return;
        dispatch({ type: 'pointer-leave', at: Date.now() });
        if (!element.contains(document.activeElement)) {
          active = null;
        }
        syncItem(item);
      },
      { signal },
    );

    element.addEventListener(
      'pointerdown',
      (event) => {
        if (event.pointerType !== 'touch' || item.pinned) return;
        activate(item);
        dispatch({ type: 'touch-start', at: Date.now() });
      },
      { signal },
    );

    const endTouch = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch' || item.pinned) return;
      if (active !== item) return;
      dispatch({ type: 'touch-end', at: Date.now() });
    };
    element.addEventListener('pointerup', endTouch, { signal });
    element.addEventListener('pointercancel', endTouch, { signal });

    element.addEventListener(
      'focusin',
      () => {
        if (active === item || item.pinned) return;
        activate(item);
      },
      { signal },
    );

    element.addEventListener(
      'focusout',
      (event) => {
        if (active !== item || item.pinned) return;
        const next = event.relatedTarget;
        if (next instanceof Node && element.contains(next)) return;
        dispatch({ type: 'pointer-leave', at: Date.now() });
        active = null;
        syncItem(item);
      },
      { signal },
    );
  }

  for (const element of root.querySelectorAll<HTMLElement>('[data-vocab-id]')) {
    const vocab = vocabById.get(element.dataset.vocabId ?? '');
    if (!vocab) continue;
    const item = makeItem(element, () =>
      buildVocabHelp(vocab, settings.language).filter(
        (line) => line.label !== '拼音',
      ),
    );
    if (item) attach(item);
  }

  for (const element of root.querySelectorAll<HTMLElement>('[data-language-point-id]')) {
    const point = pointById.get(element.dataset.languagePointId ?? '');
    if (!point) continue;
    const item = makeItem(element, () => buildLanguagePointHelp(point));
    if (item) attach(item);
  }

  function handleKeyDown(event: KeyboardEvent): void {
    if (event.key !== HOLD_KEY || isEditableTarget(event.target)) return;
    if (!active) {
      const focused =
        document.activeElement instanceof HTMLElement
          ? document.activeElement.closest<HTMLElement>(
              '[data-vocab-id], [data-language-point-id]',
            )
          : null;
      const focusedItem = focused ? itemFromElement(focused) : null;
      if (focusedItem) activate(focusedItem);
    }
    if (!active) return;
    event.preventDefault();
    dispatch({ type: 'key-down', at: Date.now() });
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (event.key !== HOLD_KEY || isEditableTarget(event.target)) return;
    if (!active) return;
    dispatch({ type: 'key-up', at: Date.now() });
  }

  document.addEventListener('keydown', handleKeyDown, { signal });
  document.addEventListener('keyup', handleKeyUp, { signal });

  return () => {
    clearTimer();
    abort.abort();
  };
}

function initLessonList(root: HTMLElement): () => void {
  const progress = readChecklist();
  for (const row of root.querySelectorAll<HTMLElement>('[data-list-lesson]')) {
    const lessonId = row.dataset.lessonId;
    const lesson = lessonId ? LESSONS_BY_ID.get(lessonId) : undefined;
    if (!lesson) continue;
    const summary = summarizeLessonChecklist(lesson, progress);
    const countEl = row.querySelector<HTMLElement>('[data-lesson-count]');
    if (countEl) {
      countEl.textContent = `练习 ${summary.done}/${summary.total}`;
    }
    const sealEl = row.querySelector<HTMLElement>('[data-lesson-seal]');
    if (sealEl) sealEl.hidden = !summary.complete;
    row.classList.toggle('ls-complete', summary.complete);
  }
  return () => {};
}

function initLessonPage(
  pageRoot: HTMLElement,
  lesson: LessonViewLesson,
): () => void {
  const abort = new AbortController();
  const { signal } = abort;

  const passage = pageRoot.querySelector<HTMLElement>('.ls-passage');
  const modeButtons = Array.from(
    pageRoot.querySelectorAll<HTMLButtonElement>('[data-pinyin-mode]'),
  );
  const hintEl = pageRoot.querySelector<HTMLElement>('[data-pinyin-hint]');
  let mode: PinyinMode = readPinyinMode();

  function applyPinyinMode(next: PinyinMode): void {
    mode = next;
    if (passage) {
      passage.classList.remove('ls-mode-all', 'ls-mode-difficult', 'ls-mode-tones');
      passage.classList.add(`ls-mode-${mode}`);
      for (const rt of passage.querySelectorAll<HTMLElement>('rt')) {
        rt.textContent = pinyinRtText(
          mode,
          rt.dataset.full ?? '',
          rt.dataset.tone ?? '',
        );
      }
    }
    for (const button of modeButtons) {
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.pinyinMode === mode),
      );
    }
    if (hintEl) hintEl.textContent = pinyinModeHint(mode);
  }

  for (const button of modeButtons) {
    button.addEventListener(
      'click',
      () => {
        const next = parsePinyinMode(button.dataset.pinyinMode ?? null);
        try {
          savePinyinMode(localStorage, next);
        } catch {
          // Keep the mode in memory when storage is unavailable.
        }
        applyPinyinMode(next);
      },
      { signal },
    );
  }
  applyPinyinMode(mode);

  const sheet = pageRoot.querySelector<HTMLElement>('#ls-word-sheet');
  if (sheet) {
    const titleEl = sheet.querySelector<HTMLElement>('#ls-sheet-hanzi');
    const pinyinEl = sheet.querySelector<HTMLElement>('#ls-sheet-pinyin');
    const linesEl = sheet.querySelector<HTMLElement>('#ls-sheet-lines');
    const closeButton = sheet.querySelector<HTMLButtonElement>('#ls-sheet-close');
    const vocabById = new Map(
      (lesson.vocab ?? []).map((vocab) => [vocab.id, vocab]),
    );
    const textById = new Map(
      (lesson.text ?? []).map((item) => [item.id, item]),
    );
    let trigger: HTMLElement | null = null;

    function closeSheet(): void {
      if (sheet?.hidden) return;
      if (sheet) sheet.hidden = true;
      const previous = trigger;
      trigger = null;
      previous?.focus();
    }

    function openSheet(button: HTMLButtonElement): void {
      if (!linesEl || !titleEl || !pinyinEl || !sheet) return;
      const vocabId = button.dataset.vocabId ?? '';
      const vocab = vocabId ? vocabById.get(vocabId) : undefined;
      const item = textById.get(button.dataset.itemId ?? '');
      const settings = readSettings();
      const help = buildPassageHelp({
        tokenHanzi: button.dataset.hanzi ?? '',
        tokenPinyin: button.dataset.pinyin ?? '',
        vocab,
        item,
        language: settings.language,
      });
      titleEl.textContent = help.hanzi;
      pinyinEl.textContent = help.pinyin;
      const nodes = help.lines.map((line) => {
        const p = document.createElement('p');
        const label = document.createElement('span');
        label.className = 'ls-sheet-label';
        label.textContent = `${line.label} `;
        const value = document.createElement('span');
        value.className = 'ls-sheet-value';
        value.textContent = line.value;
        p.append(label, value);
        return p;
      });
      linesEl.replaceChildren(...nodes);
      sheet.hidden = false;
      trigger = button;
      closeButton?.focus();
    }

    pageRoot.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Element)) return;
        const word = event.target.closest<HTMLButtonElement>('.ls-word');
        if (word) openSheet(word);
      },
      { signal },
    );
    closeButton?.addEventListener('click', closeSheet, { signal });
    sheet.addEventListener(
      'click',
      (event) => {
        if (event.target === sheet) closeSheet();
      },
      { signal },
    );
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && !sheet.hidden) closeSheet();
      },
      { signal },
    );
  }

  return () => abort.abort();
}

function initOfflineBadges(): () => void {
  const badges = Array.from(
    document.querySelectorAll<HTMLElement>('[data-offline-badge]'),
  );
  if (badges.length === 0) return () => {};

  function update(): void {
    const hasController =
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller);
    const show = shouldShowOfflineBadge({
      serviceWorkerController: hasController,
      online: navigator.onLine,
    });
    for (const badge of badges) {
      badge.hidden = !show;
    }
  }

  update();
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  const serviceWorker = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
  serviceWorker?.addEventListener('controllerchange', update);

  return () => {
    window.removeEventListener('online', update);
    window.removeEventListener('offline', update);
    serviceWorker?.removeEventListener('controllerchange', update);
  };
}

let cleanups: Array<() => void> = [];

function teardownLessons(): void {
  for (const cleanup of cleanups) cleanup();
  cleanups = [];
}

function setupLessons(): void {
  teardownLessons();

  const listRoot = document.querySelector<HTMLElement>('[data-lesson-list]');
  if (listRoot) cleanups.push(initLessonList(listRoot));

  const pageRoot = document.querySelector<HTMLElement>('[data-lesson-page]');
  const browseRoot = document.getElementById('lesson-browse');
  const lessonId = pageRoot?.dataset.lessonId ?? browseRoot?.dataset.lessonId;
  const lesson = lessonId ? LESSONS_BY_ID.get(lessonId) : undefined;

  if (lesson && pageRoot) cleanups.push(initLessonPage(pageRoot, lesson));
  if (lesson && browseRoot) {
    cleanups.push(initBrowse(browseRoot, lesson as unknown as BrowseLesson));
  }
  cleanups.push(initOfflineBadges());
}

document.addEventListener('astro:page-load', setupLessons);
document.addEventListener('astro:before-swap', () => {
  teardownLessons();
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupLessons, { once: true });
} else {
  setupLessons();
}
