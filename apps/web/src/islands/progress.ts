import { createStore, type ProgressStore } from '../lib/store.ts';
import {
  countProgressEntries,
  exportFilename,
  formatImportMessage,
} from '../lib/progress-transfer.ts';
import { summarizeProgress } from '../lib/progress-summary.ts';
import {
  appendCalibrationRow,
  buildCardInfos,
  buildSessionHistory,
  computeDueForecast,
  computeFrontLedger,
  computeLatestCalibrationActual,
  computeRetention,
  computeStreakDays,
  computeToneGrid,
  formatPercent,
  formatRelativeDay,
  hasAnyProgress,
  loadCalibrationRows,
  saveCalibrationRows,
  type CalibrationRow,
  type FrontKey,
  type RetentionPredictor,
} from '../lib/progress-metrics.ts';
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

function initProgress(root: HTMLElement): void {
  const exportButton = root.querySelector<HTMLButtonElement>('#export-progress');
  const importButton = root.querySelector<HTMLButtonElement>('#import-progress');
  const fileInput = root.querySelector<HTMLInputElement>('#import-progress-file');
  const status = root.querySelector<HTMLElement>('#progress-status');
  if (!exportButton || !importButton || !fileInput || !status) return;

  function setStatus(message: string, isError = false): void {
    status.textContent = message;
    status.classList.toggle('error-text', isError);
  }

  exportButton.addEventListener('click', () => {
    let store: ProgressStore;
    try {
      store = createStore(localStorage);
    } catch {
      setStatus('无法读取本地进度', true);
      return;
    }

    try {
      const blob = new Blob([store.exportJson()], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = exportFilename(new Date());
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      const counts = countProgressEntries(store.getDocument());
      setStatus(`已导出：${counts.cards} 张卡片，${counts.reviews} 条复习记录`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setStatus(`导出失败：${detail}`, true);
    }
  });

  importButton.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    void file
      .text()
      .then((text) => {
        let store: ProgressStore;
        try {
          store = createStore(localStorage);
        } catch {
          setStatus('无法读取本地进度', true);
          return;
        }

        try {
          const document = store.importJson(text);
          setStatus(
            formatImportMessage(countProgressEntries(document)),
          );
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          setStatus(`导入失败：${detail}。本地进度未改变。`, true);
        }
      })
      .catch(() => {
        setStatus('导入失败：无法读取文件。本地进度未改变。', true);
      })
      .finally(() => {
        fileInput.value = '';
      });
  });
}

async function initProgressDashboard(root: HTMLElement): Promise<void> {
  let store: ProgressStore;
  try {
    store = createStore(localStorage);
  } catch {
    const banner = root.querySelector<HTMLElement>('#pg-empty-state');
    if (banner) {
      banner.hidden = false;
      const note = banner.querySelector<HTMLElement>('.meta-09');
      if (note) note.textContent = '无法读取本机进度。请检查浏览器存储权限后重试。';
    }
    const hint = document.getElementById('pg-retention-hint');
    if (hint) {
      hint.textContent = '无法读取本机进度';
      hint.hidden = false;
    }
    return;
  }

  const model = await createRetentionModel();
  if (!root.isConnected) return;

  const progressDocument = store.getDocument();
  const now = new Date();
  const counts = summarizeProgress(progressDocument, now, {
    cardIds: CARDS.map((card) => card.id),
  });
  const retention = computeRetention(progressDocument, now, model);
  const forecast = computeDueForecast(progressDocument, CARDS, now);
  const ledger = computeFrontLedger(progressDocument, CARDS, now, model);
  const streak = computeStreakDays(progressDocument.reviews, now);
  const sessions = buildSessionHistory(progressDocument.reviews);
  const toneGrid = computeToneGrid(progressDocument, CARDS);
  const actual = computeLatestCalibrationActual(progressDocument.reviews);

  let calibrationRows: CalibrationRow[] = [];
  try {
    calibrationRows = loadCalibrationRows(localStorage);
  } catch {
    calibrationRows = [];
  }

  const retentionText = formatPercent(retention.retention);
  setText('pg-retention', retentionText);
  setText('pg-retention-big', retentionText);
  setText('pg-retention-expected', `期望 ${formatPercent(retention.expected)}`);
  setText('pg-due-today', String(forecast.today));
  setText('pg-learned', String(counts.learned));
  setText(
    'pg-streak',
    `连续 ${streak} 天（次要指标，不作为学习目标）`,
  );
  const headerHint = document.getElementById('pg-retention-hint');
  if (headerHint) headerHint.hidden = retention.retention !== null;

  if (retention.retention === null) {
    setText('pg-retention-delta', '等待第一次复习');
    setText(
      'pg-retention-note',
      'FSRS 记忆保持估计来自本机卡片状态；校准从第一次复习后开始。',
    );
  } else {
    const points = Math.abs(
      Math.round((retention.retention - retention.expected) * 100),
    );
    setText(
      'pg-retention-delta',
      retention.retention < retention.expected
        ? `低于期望 ${points} 个百分点`
        : retention.retention > retention.expected
          ? `高于期望 ${points} 个百分点`
          : '达到期望',
    );
    setText(
      'pg-retention-note',
      `基于 ${retention.sampledCards} 张有复习状态的卡片，用当前 FSRS-7 模型估计此刻的可提取率。`,
    );
  }

  setText('pg-reviews-count', String(progressDocument.reviews.length));
  setText('pg-distinct-count', String(Object.keys(progressDocument.cards).length));
  setText('pg-due-count', String(forecast.today));
  setText('pg-remaining-count', String(counts.remaining));
  setHidden('pg-empty-state', hasAnyProgress(progressDocument));

  setText('pg-forecast-today', String(forecast.today));
  setText('pg-forecast-tomorrow', String(forecast.tomorrow));
  setText('pg-forecast-day-after', String(forecast.dayAfter));
  const forecastList = root.querySelector<HTMLElement>('.pg-forecast');
  if (forecastList) {
    forecastList.setAttribute(
      'aria-label',
      `到期预测：今天 ${forecast.today}，明天 ${forecast.tomorrow}，后天 ${forecast.dayAfter}`,
    );
  }
  setText(
    'pg-forecast-note',
    retention.retention === null
      ? '记忆保持估计在第一次复习后开始累积。'
      : retention.retention < retention.expected
        ? `保持 ${formatPercent(retention.retention)}，低于期望 ${formatPercent(retention.expected)}：先按计划复习，不必临时加量。`
        : `保持 ${formatPercent(retention.retention)}，不低于期望 ${formatPercent(retention.expected)}：按计划继续即可。`,
  );

  for (const row of root.querySelectorAll<HTMLElement>('[data-pg-front]')) {
    const key = row.dataset.pgFront as FrontKey | undefined;
    const front = ledger.find((item) => item.key === key);
    if (!front) continue;
    const due = row.querySelector<HTMLElement>('[data-pg-front-due]');
    if (due) due.textContent = String(front.due);
    const strength = row.querySelector<HTMLElement>('[data-pg-front-strength]');
    if (strength) {
      strength.textContent =
        front.strength === null ? '—' : formatPercent(front.strength);
    }
    const learned = row.querySelector<HTMLElement>('[data-pg-front-learned]');
    if (learned) learned.textContent = String(front.learned);
    const last = row.querySelector<HTMLElement>('[data-pg-front-last]');
    if (last) {
      last.textContent = front.lastPracticedAt
        ? formatRelativeDay(front.lastPracticedAt, now)
        : '—';
    }
  }

  const calForm = root.querySelector<HTMLElement>('#pg-cal-form');
  const calEmpty = root.querySelector<HTMLElement>('#pg-cal-empty');
  const calRange = root.querySelector<HTMLInputElement>('#pg-cal-range');
  const calValue = root.querySelector<HTMLElement>('#pg-cal-value');
  const calSubmit = root.querySelector<HTMLButtonElement>('#pg-cal-submit');
  const calError = root.querySelector<HTMLElement>('#pg-cal-error');
  const calResult = root.querySelector<HTMLElement>('#pg-cal-result');
  const calStatus = root.querySelector<HTMLElement>('#pg-cal-status');
  const calDetail = root.querySelector<HTMLElement>('#pg-cal-detail');
  const calReset = root.querySelector<HTMLButtonElement>('#pg-cal-reset');
  const calHistory = root.querySelector<HTMLElement>('#pg-cal-history');

  function renderCalibrationHistory(): void {
    if (!calHistory) return;
    calHistory.replaceChildren();
    if (calibrationRows.length === 0) {
      calHistory.hidden = true;
      return;
    }
    calHistory.hidden = false;
    const heading = document.createElement('p');
    heading.className = 'meta-09';
    heading.textContent = `已记录 ${calibrationRows.length} 次校准（最近 ${Math.min(3, calibrationRows.length)} 次）：`;
    calHistory.append(heading);
    for (const row of calibrationRows.slice(-3).reverse()) {
      const line = document.createElement('p');
      line.className = 'meta';
      const diff = row.predicted - row.actual;
      const diffText =
        diff > 0 ? `高估 ${diff}` : diff < 0 ? `低估 ${Math.abs(diff)}` : '刚好';
      line.textContent = `${row.at.slice(0, 10)}：预估 ${row.predicted}/10 · 实际 ${row.actual}/10（${diffText}）`;
      calHistory.append(line);
    }
  }

  renderCalibrationHistory();

  if (actual === null) {
    if (calEmpty) calEmpty.hidden = false;
    if (calForm) calForm.hidden = true;
    if (calResult) calResult.hidden = true;
  } else if (
    calForm &&
    calRange &&
    calValue &&
    calSubmit &&
    calStatus &&
    calDetail &&
    calResult
  ) {
    if (calEmpty) calEmpty.hidden = true;
    calForm.hidden = false;

    const syncRange = (): void => {
      calValue.textContent = `${calRange.value}/10`;
    };
    syncRange();
    calRange.addEventListener('input', syncRange);

    const setCalibrationError = (message: string | null): void => {
      if (!calError) return;
      calError.textContent = message ?? '';
      calError.hidden = message === null;
    };

    calSubmit.addEventListener('click', () => {
      setCalibrationError(null);
      const predicted = Number.parseInt(calRange.value, 10);
      if (!Number.isInteger(predicted) || predicted < 0 || predicted > 10) {
        setCalibrationError('请输入 0 到 10 之间的整数');
        return;
      }
      const row: CalibrationRow = {
        predicted,
        actual,
        at: new Date().toISOString(),
      };
      try {
        calibrationRows = saveCalibrationRows(
          localStorage,
          appendCalibrationRow(calibrationRows, row),
        );
      } catch {
        setCalibrationError('无法保存校准记录：本地存储不可用');
        return;
      }

      const diff = predicted - actual;
      calStatus.className = `pg-cal-status ${diff > 0 ? 'over' : diff < 0 ? 'under' : 'exact'}`;
      calStatus.textContent =
        diff > 0
          ? `⚠ 高估 ${diff} 项：你预估 ${predicted}/10，实际记得 ${actual}/10`
          : diff < 0
            ? `✓ 低估 ${Math.abs(diff)} 项：你预估 ${predicted}/10，实际记得 ${actual}/10`
            : `＝ 刚好：你预估 ${predicted}/10，实际记得 ${actual}/10`;
      calDetail.textContent =
        '延迟判断（delayed JOL）比刚学完立刻判断更准；这是校准检查，不是考试分数，也不改复习间隔。';
      calResult.hidden = false;
      calSubmit.disabled = true;
      calReset?.focus();
      renderCalibrationHistory();
    });

    calReset?.addEventListener('click', () => {
      calResult.hidden = true;
      calSubmit.disabled = false;
      calRange.focus();
    });
  } else {
    if (calEmpty) calEmpty.hidden = false;
    if (calForm) calForm.hidden = true;
  }

  const toneEmpty = root.querySelector<HTMLElement>('#pg-tone-empty');
  const toneWrap = root.querySelector<HTMLElement>('#pg-tone-wrap');
  if (!toneGrid.dataAvailable) {
    if (toneEmpty) toneEmpty.hidden = false;
    if (toneWrap) toneWrap.hidden = true;
  } else {
    if (toneEmpty) toneEmpty.hidden = true;
    if (toneWrap) toneWrap.hidden = false;
    for (const row of toneGrid.rows) {
      for (const cell of row.cells) {
        const td = root.querySelector<HTMLElement>(
          `[data-tone-cell="${cell.first}:${cell.second}"]`,
        );
        if (!td) continue;
        const num = td.querySelector<HTMLElement>('.pg-num');
        const weak = td.querySelector<HTMLElement>('.pg-weak-label');
        if (num) {
          num.textContent =
            cell.attempts > 0 ? formatPercent(cell.accuracy) : '—';
        }
        td.classList.toggle('weak', cell.weak);
        if (weak) weak.hidden = !cell.weak;
        td.setAttribute(
          'aria-label',
          `${cell.label} ${cell.attempts > 0 ? formatPercent(cell.accuracy) : '暂无数据'}${cell.weak ? '，弱' : ''}`,
        );
      }
    }
  }

  const historyEmpty = root.querySelector<HTMLElement>('#pg-history-empty');
  const historyList = root.querySelector<HTMLElement>('#pg-history-list');
  if (sessions.length === 0) {
    if (historyEmpty) historyEmpty.hidden = false;
    if (historyList) historyList.hidden = true;
  } else if (historyList) {
    if (historyEmpty) historyEmpty.hidden = true;
    historyList.hidden = false;
    historyList.replaceChildren();
    for (const session of sessions) {
      const item = document.createElement('li');
      const top = document.createElement('div');
      top.className = 'pg-h-top';
      const date = document.createElement('span');
      date.textContent = session.day.slice(5);
      const count = document.createElement('span');
      count.textContent = `复习 ${session.reviews} 项`;
      top.append(date, count);
      const sub = document.createElement('span');
      sub.className = 'pg-h-sub';
      sub.textContent = `重来 ${session.again} · 困难 ${session.hard} · 良好 ${session.good} · 容易 ${session.easy}`;
      item.append(top, sub);
      historyList.append(item);
    }
  }
}

async function setupProgress(): Promise<void> {
  const transferRoot = document.getElementById('progress-island');
  if (transferRoot && transferRoot.dataset.progressReady !== 'true') {
    transferRoot.dataset.progressReady = 'true';
    initProgress(transferRoot);
  }

  const dashboardRoot = document.getElementById('progress-dashboard');
  if (
    dashboardRoot &&
    dashboardRoot.dataset.progressReady !== 'true'
  ) {
    dashboardRoot.dataset.progressReady = 'true';
    await initProgressDashboard(dashboardRoot);
  }
}

document.addEventListener('astro:page-load', () => {
  void setupProgress();
});

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    () => {
      void setupProgress();
    },
    { once: true },
  );
} else {
  void setupProgress();
}
