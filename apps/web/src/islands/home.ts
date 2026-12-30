import { createStore, type ProgressStore } from '../lib/store.ts';
import { buildCardInfos, formatPercent, type RetentionPredictor } from '../lib/progress-metrics.ts';
import { summarizeHome } from '../lib/home-summary.ts';
import { getScheduler } from '../lib/scheduler.ts';
import type { LessonInput } from '../lib/cards.ts';

const lessonModules = import.meta.glob('../generated/lessons/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;
const LESSONS = Object.values(lessonModules) as LessonInput[];
const CARDS = buildCardInfos(LESSONS);

function setText(id: string, value: string): void {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function setHidden(id: string, hidden: boolean): void {
  const element = document.getElementById(id);
  if (element) element.hidden = hidden;
}

async function createRetentionModel(): Promise<RetentionPredictor | null> {
  try {
    const scheduler = await getScheduler();
    return {
      forgettingCurve: (memoryState, elapsedDays) =>
        scheduler.model.forgettingCurve(memoryState as never, elapsedDays) as number,
    };
  } catch {
    return null;
  }
}

async function initHome(root: HTMLElement): Promise<void> {
  let store: ProgressStore;
  try {
    store = createStore(localStorage);
  } catch {
    setHidden('home-empty', false);
    setText('home-retention-hint', '无法读取本机进度');
    setHidden('home-retention-hint', false);
    return;
  }

  const model = await createRetentionModel();
  if (!root.isConnected) return;

  const summary = summarizeHome(
    store.getDocument(),
    CARDS,
    new Date(),
    model,
  );

  setText('home-retention', formatPercent(summary.retention));
  setText(
    'home-retention-expected',
    `期望 ${formatPercent(summary.expectedRetention)}`,
  );
  setText('home-due-today', String(summary.dueToday));
  setText('home-learned', String(summary.learned));
  setText('home-streak', `连续 ${summary.streakDays} 天（次要）`);
  setHidden('home-empty', !summary.empty);

  const retentionHint = document.getElementById('home-retention-hint');
  if (retentionHint) {
    retentionHint.textContent = '校准从第一次复习后开始。';
    retentionHint.hidden = summary.retention !== null;
  }

  for (const row of root.querySelectorAll<HTMLElement>('[data-front]')) {
    const key = row.dataset.front;
    const front = summary.fronts.find((item) => item.key === key);
    if (!front) continue;

    const dueLink = row.querySelector<HTMLAnchorElement>('[data-front-due]');
    if (dueLink) {
      dueLink.href = front.href;
      dueLink.setAttribute(
        'aria-label',
        `${front.name}到期 ${front.due} 张，打开${front.name}方向`,
      );
    }
    const dueCount = row.querySelector<HTMLElement>('[data-front-due-count]');
    if (dueCount) dueCount.textContent = String(front.due);

    const task = row.querySelector<HTMLElement>('[data-front-task]');
    if (task) task.textContent = front.nextTask ?? '暂无卡片';

    const last = row.querySelector<HTMLElement>('[data-front-last]');
    if (last) last.textContent = `上次：${front.lastPracticedLabel}`;
  }
}

async function setupHome(): Promise<void> {
  const root = document.getElementById('home-island');
  if (!root || root.dataset.homeReady === 'true') return;
  root.dataset.homeReady = 'true';
  await initHome(root);
}

document.addEventListener('astro:page-load', () => {
  void setupHome();
});

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    () => {
      void setupHome();
    },
    { once: true },
  );
} else {
  void setupHome();
}
