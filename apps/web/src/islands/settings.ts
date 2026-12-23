import { loadHelpSettings, saveHelpSettings } from '../lib/help-settings.ts';
import { parseSettingsForm } from '../lib/settings-form.ts';

function initSettingsForm(root: HTMLElement): void {
  const form = root.querySelector<HTMLFormElement>('#settings-form');
  const status = root.querySelector<HTMLElement>('#settings-status');
  const thresholdInput = root.querySelector<HTMLInputElement>('#hover-threshold');
  const languageInputs = Array.from(
    root.querySelectorAll<HTMLInputElement>('input[name="language"]'),
  );
  if (!form || !status || !thresholdInput) return;

  function setStatus(message: string, isError = false): void {
    status.textContent = message;
    status.classList.toggle('error-text', isError);
  }

  try {
    const current = loadHelpSettings(localStorage);
    for (const input of languageInputs) {
      input.checked = input.value === current.language;
    }
    thresholdInput.value = String(current.hoverThresholdMs);
  } catch {
    setStatus('无法读取已保存的设置', true);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const selected = languageInputs.find((input) => input.checked);
    const result = parseSettingsForm({
      language: selected?.value ?? '',
      hoverThresholdMs: thresholdInput.value,
    });

    if (!result.ok) {
      setStatus(result.message, true);
      if (result.field === 'hoverThresholdMs') {
        thresholdInput.setAttribute('aria-invalid', 'true');
        thresholdInput.focus();
      }
      return;
    }

    thresholdInput.removeAttribute('aria-invalid');
    try {
      const saved = saveHelpSettings(localStorage, result.settings);
      const languageLabel = saved.language === 'es' ? 'Español' : 'English';
      setStatus(
        `已保存：帮助语言 ${languageLabel}，悬停 ${saved.hoverThresholdMs} 毫秒`,
      );
    } catch {
      setStatus('保存失败：无法写入本地存储', true);
    }
  });
}

function setupSettings(): void {
  const root = document.getElementById('settings-island');
  if (!root || root.dataset.settingsReady === 'true') return;
  root.dataset.settingsReady = 'true';
  initSettingsForm(root);
}

document.addEventListener('astro:page-load', setupSettings);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupSettings, { once: true });
} else {
  setupSettings();
}
