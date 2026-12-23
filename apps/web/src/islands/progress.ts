import { createStore, type ProgressStore } from '../lib/store.ts';
import {
  countProgressEntries,
  exportFilename,
  formatImportMessage,
} from '../lib/progress-transfer.ts';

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

function setupProgress(): void {
  const root = document.getElementById('progress-island');
  if (!root || root.dataset.progressReady === 'true') return;
  root.dataset.progressReady = 'true';
  initProgress(root);
}

document.addEventListener('astro:page-load', setupProgress);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupProgress, { once: true });
} else {
  setupProgress();
}
