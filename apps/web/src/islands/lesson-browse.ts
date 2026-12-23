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

const HOLD_KEY = '?';

const lessonModules = import.meta.glob('../generated/lessons/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const LESSONS_BY_ID = new Map<string, BrowseLesson>();
for (const raw of Object.values(lessonModules)) {
  const lesson = raw as BrowseLesson;
  LESSONS_BY_ID.set(lesson.id, lesson);
}

interface BrowseItem {
  element: HTMLElement;
  helpEl: HTMLElement;
  lines: () => BrowseHelpLine[];
  state: DisclosureState;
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

function initBrowse(root: HTMLElement, lesson: BrowseLesson): () => void {
  const settings = readSettings();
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

  function clearHelp(item: BrowseItem): void {
    item.helpEl.replaceChildren();
    item.helpEl.hidden = true;
  }

  function renderHelp(item: BrowseItem): void {
    const lines = item.lines();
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
    item.helpEl.replaceChildren(...nodes);
    item.helpEl.hidden = nodes.length === 0;
  }

  function sync(): void {
    clearTimer();
    if (!active) return;

    if (active.state.phase === 'hover-pending' && active.state.pendingUntil !== null) {
      const remaining = Math.max(0, active.state.pendingUntil - Date.now());
      timer = window.setTimeout(() => {
        timer = null;
        dispatch({ type: 'tick', at: Date.now() });
      }, remaining);
    }

    if (active.state.helpVisible) {
      renderHelp(active);
    } else {
      clearHelp(active);
    }
  }

  function dispatch(event: DisclosureEvent): void {
    if (!active) return;
    active.state = reduceDisclosure(active.state, event, {
      hoverThresholdMs: settings.hoverThresholdMs,
    });
    sync();
  }

  function makeItem(
    element: HTMLElement,
    lines: () => BrowseHelpLine[],
  ): BrowseItem | null {
    const helpEl = element.querySelector<HTMLElement>('.browse-help');
    if (!helpEl) return null;
    return { element, helpEl, lines, state: initialDisclosureState() };
  }

  const items = new Map<HTMLElement, BrowseItem>();

  function activate(item: BrowseItem): void {
    if (active && active.element !== item.element) clearHelp(active);
    active = item;
    active.state = initialDisclosureState();
    sync();
  }

  function itemFromElement(element: HTMLElement): BrowseItem | null {
    return items.get(element) ?? null;
  }

  function attach(item: BrowseItem): void {
    const { element } = item;
    items.set(element, item);

    element.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      activate(item);
      dispatch({ type: 'pointer-enter', at: Date.now() });
    });

    element.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'touch') return;
      if (active !== item) return;
      dispatch({ type: 'pointer-leave', at: Date.now() });
      if (document.activeElement !== element) {
        active = null;
      }
    });

    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch') return;
      activate(item);
      dispatch({ type: 'touch-start', at: Date.now() });
    });

    const endTouch = (event: PointerEvent): void => {
      if (event.pointerType !== 'touch') return;
      if (active !== item) return;
      dispatch({ type: 'touch-end', at: Date.now() });
    };
    element.addEventListener('pointerup', endTouch);
    element.addEventListener('pointercancel', endTouch);

    element.addEventListener('focusin', () => {
      if (active === item) return;
      activate(item);
    });

    element.addEventListener('focusout', () => {
      if (active !== item) return;
      dispatch({ type: 'pointer-leave', at: Date.now() });
      active = null;
    });
  }

  for (const element of root.querySelectorAll<HTMLElement>('[data-vocab-id]')) {
    const vocab = vocabById.get(element.dataset.vocabId ?? '');
    if (!vocab) continue;
    const item = makeItem(element, () => buildVocabHelp(vocab, settings.language));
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
          ? document.activeElement.closest<HTMLElement>('.browse-item')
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

  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);

  return () => {
    clearTimer();
    if (active) clearHelp(active);
    active = null;
    document.removeEventListener('keydown', handleKeyDown);
    document.removeEventListener('keyup', handleKeyUp);
  };
}

let cleanup: (() => void) | null = null;

function setupBrowse(): void {
  const root = document.getElementById('lesson-browse');
  if (!root) {
    cleanup?.();
    cleanup = null;
    return;
  }
  if (cleanup && root.dataset.browseReady === 'true') return;
  cleanup?.();
  cleanup = null;

  const lessonId = root.dataset.lessonId;
  const lesson = lessonId ? LESSONS_BY_ID.get(lessonId) : undefined;
  if (!lesson) return;

  root.dataset.browseReady = 'true';
  cleanup = initBrowse(root, lesson);
}

document.addEventListener('astro:page-load', setupBrowse);
document.addEventListener('astro:before-swap', () => {
  cleanup?.();
  cleanup = null;
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupBrowse, { once: true });
} else {
  setupBrowse();
}
