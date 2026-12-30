import { loadHelpSettings, saveHelpSettings } from '../lib/help-settings.ts';
import { parseSettingsForm } from '../lib/settings-form.ts';
import {
  offlineStatusLabel,
  loadGradingMode,
  loadPinyinMode,
  loadVoiceWordmatch,
  saveGradingMode,
  savePinyinMode,
  saveVoiceWordmatch,
  type GradingMode,
  type PinyinMode,
  type VoiceWordmatch,
} from '../lib/settings-extra.ts';
import { createStore, type ProgressStore } from '../lib/store.ts';
import {
  countProgressEntries,
  exportFilename,
  formatImportMessage,
} from '../lib/progress-transfer.ts';

const PINYIN_LABELS: Record<PinyinMode, string> = {
  all: '全部',
  difficult: '难词',
  tones: '只标声调',
};

function must<T extends HTMLElement>(
  root: ParentNode,
  selector: string,
): T {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing settings element ${selector}`);
  }
  return element;
}

function setMessage(
  element: HTMLElement,
  message: string,
  isError = false,
): void {
  element.textContent = message;
  element.classList.toggle('error-text', isError);
}

function formatSecondsLabel(ms: number): string {
  return `${String(parseFloat((ms / 1000).toFixed(3)))} 秒`;
}

function initSettings(root: HTMLElement): () => void {
  const form = must<HTMLFormElement>(root, '#settings-form');
  const languageInputs = Array.from(
    root.querySelectorAll<HTMLInputElement>('input[name="language"]'),
  );
  const thresholdInput = must<HTMLInputElement>(root, '#hover-threshold');
  const thresholdReadout = must<HTMLElement>(root, '#st-hover-readout');
  const thresholdError = must<HTMLElement>(root, '#st-hover-error');
  const languageStatus = must<HTMLElement>(root, '#st-language-status');
  const helpStatus = must<HTMLElement>(root, '#st-help-status');

  const pinyinInputs = Array.from(
    root.querySelectorAll<HTMLInputElement>('input[name="pinyinMode"]'),
  );
  const pinyinStatus = must<HTMLElement>(root, '#st-pinyin-status');
  const gradingInputs = Array.from(
    root.querySelectorAll<HTMLInputElement>('input[name="gradingMode"]'),
  );
  const gradingStatus = must<HTMLElement>(root, '#st-grading-status');
  const wordmatchInput = must<HTMLInputElement>(root, '#voice-wordmatch');
  const wordmatchStatus = must<HTMLElement>(root, '#st-wordmatch-status');

  const exportButton = must<HTMLButtonElement>(root, '#export-progress');
  const importButton = must<HTMLButtonElement>(root, '#import-progress');
  const fileInput = must<HTMLInputElement>(root, '#import-progress-file');
  const dataStatus = must<HTMLElement>(root, '#progress-status');
  const confirmBox = must<HTMLElement>(root, '#import-confirm');
  const confirmText = must<HTMLElement>(root, '#import-confirm-text');
  const cancelButton = must<HTMLButtonElement>(root, '#import-cancel');
  const confirmButton = must<HTMLButtonElement>(root, '#import-confirm-button');
  const offlineStatus = must<HTMLElement>(root, '#st-offline-status');

  let stagedImportText: string | null = null;

  function saveHelpField(field: 'language' | 'hoverThresholdMs'): void {
    const selected = languageInputs.find((input) => input.checked)?.value ?? '';
    const result = parseSettingsForm({
      language: selected,
      hoverThresholdMs: thresholdInput.value,
    });

    if (!result.ok) {
      if (result.field === 'hoverThresholdMs') {
        thresholdInput.setAttribute('aria-invalid', 'true');
        thresholdError.textContent = result.message;
        thresholdReadout.textContent = '—';
        setMessage(helpStatus, '未保存：请修正悬停时间', true);
      } else {
        setMessage(languageStatus, result.message, true);
      }
      return;
    }

    thresholdInput.removeAttribute('aria-invalid');
    thresholdError.textContent = '';
    thresholdReadout.textContent = formatSecondsLabel(
      result.settings.hoverThresholdMs,
    );

    try {
      const saved = saveHelpSettings(localStorage, result.settings);
      const languageLabel = saved.language === 'es' ? 'Español' : 'English';
      if (field === 'language') {
        setMessage(languageStatus, `已保存：帮助语言 ${languageLabel}`);
        setMessage(helpStatus, '');
      } else {
        setMessage(helpStatus, `已保存：悬停 ${saved.hoverThresholdMs} 毫秒`);
      }
    } catch {
      setMessage(helpStatus, '保存失败：无法写入本地存储', true);
    }
  }

  try {
    const current = loadHelpSettings(localStorage);
    for (const input of languageInputs) {
      input.checked = input.value === current.language;
    }
    thresholdInput.value = String(current.hoverThresholdMs);
    thresholdReadout.textContent = formatSecondsLabel(current.hoverThresholdMs);
  } catch {
    setMessage(helpStatus, '无法读取已保存的设置', true);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
  });

  for (const input of languageInputs) {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      saveHelpField('language');
    });
  }

  thresholdInput.addEventListener('input', () => {
    saveHelpField('hoverThresholdMs');
  });

  let pinyinMode = loadPinyinMode(localStorage);
  for (const input of pinyinInputs) {
    input.checked = input.value === pinyinMode;
    input.addEventListener('change', () => {
      if (!input.checked) return;
      try {
        pinyinMode = savePinyinMode(localStorage, input.value as PinyinMode);
        setMessage(
          pinyinStatus,
          `已保存：拼音显示 = ${PINYIN_LABELS[pinyinMode]}`,
        );
      } catch {
        setMessage(pinyinStatus, '保存失败：无法写入本地存储', true);
      }
    });
  }

  let gradingMode = loadGradingMode(localStorage);
  for (const input of gradingInputs) {
    input.checked = input.value === gradingMode;
    input.addEventListener('change', () => {
      if (!input.checked) return;
      try {
        gradingMode = saveGradingMode(localStorage, input.value as GradingMode);
        setMessage(
          gradingStatus,
          gradingMode === '4'
            ? '已保存：4 档评分（重来 / 困难 / 良好 / 容易）'
            : '已保存：2 档评分（重来 / 良好，默认）',
        );
      } catch {
        setMessage(gradingStatus, '保存失败：无法写入本地存储', true);
      }
    });
  }

  let wordmatch = loadVoiceWordmatch(localStorage);
  wordmatchInput.checked = wordmatch === 'on';
  wordmatchInput.addEventListener('change', () => {
    try {
      wordmatch = saveVoiceWordmatch(
        localStorage,
        wordmatchInput.checked ? 'on' : 'off',
      ) as VoiceWordmatch;
      setMessage(
        wordmatchStatus,
        wordmatch === 'on'
          ? '已开启：仅词匹配提示，不是发音评分'
          : '已关闭：不显示语音提示',
      );
    } catch {
      setMessage(wordmatchStatus, '保存失败：无法写入本地存储', true);
    }
  });

  function getStore(): ProgressStore | null {
    try {
      return createStore(localStorage);
    } catch {
      setMessage(dataStatus, '无法读取本地进度', true);
      return null;
    }
  }

  exportButton.addEventListener('click', () => {
    const store = getStore();
    if (!store) return;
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
      setMessage(
        dataStatus,
        `已导出：${counts.cards} 张卡片，${counts.reviews} 条复习记录`,
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setMessage(dataStatus, `导出失败：${detail}`, true);
    }
  });

  importButton.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    void file
      .text()
      .then((text) => {
        const store = getStore();
        if (!store) return;
        const counts = countProgressEntries(store.getDocument());
        stagedImportText = text;
        confirmText.textContent =
          `确认导入？导入会覆盖本机进度：现有 ${counts.cards} 张卡片、${counts.reviews} 条复习记录将被文件内容替换。此操作不可撤销。`;
        confirmBox.hidden = false;
        setMessage(dataStatus, '');
        cancelButton.focus();
      })
      .catch(() => {
        setMessage(dataStatus, '导入失败：无法读取文件。本地进度未改变。', true);
      })
      .finally(() => {
        fileInput.value = '';
      });
  });

  cancelButton.addEventListener('click', () => {
    confirmBox.hidden = true;
    stagedImportText = null;
    setMessage(dataStatus, '已取消导入，本机进度未变。');
    importButton.focus();
  });

  confirmButton.addEventListener('click', () => {
    if (stagedImportText === null) return;
    const store = getStore();
    if (!store) {
      confirmBox.hidden = true;
      stagedImportText = null;
      return;
    }
    try {
      const document = store.importJson(stagedImportText);
      confirmBox.hidden = true;
      stagedImportText = null;
      setMessage(
        dataStatus,
        formatImportMessage(countProgressEntries(document)),
      );
    } catch (error) {
      confirmBox.hidden = true;
      stagedImportText = null;
      const detail = error instanceof Error ? error.message : String(error);
      setMessage(dataStatus, `导入失败：${detail}。本地进度未改变。`, true);
    }
    importButton.focus();
  });

  function updateOfflineStatus(): void {
    const hasController =
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker?.controller);
    offlineStatus.textContent = offlineStatusLabel(hasController);
  }

  updateOfflineStatus();
  const serviceWorker =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator
      ? navigator.serviceWorker
      : null;
  const onControllerChange = (): void => updateOfflineStatus();
  serviceWorker?.addEventListener('controllerchange', onControllerChange);

  return () => {
    serviceWorker?.removeEventListener('controllerchange', onControllerChange);
  };
}

let cleanup: (() => void) | null = null;

function setupSettings(): void {
  const root = document.getElementById('settings-island');
  if (!root) {
    cleanup?.();
    cleanup = null;
    return;
  }
  if (cleanup && root.dataset.settingsReady === 'true') return;
  cleanup?.();
  cleanup = null;
  root.dataset.settingsReady = 'true';
  cleanup = initSettings(root);
}

document.addEventListener('astro:page-load', setupSettings);
document.addEventListener('astro:before-swap', () => {
  cleanup?.();
  cleanup = null;
});
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupSettings, { once: true });
} else {
  setupSettings();
}
