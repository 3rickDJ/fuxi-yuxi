import lesson17 from '../generated/lessons/17-他在做什么呢.json';
import lesson18 from '../generated/lessons/18-我去超市买东西.json';
import { probeAudio } from '../lib/audio-availability.ts';
import { DEFAULT_HELP_SETTINGS, loadHelpSettings } from '../lib/help-settings.ts';
import { TOUCH_LONG_PRESS_MS } from '../lib/settings-extra.ts';
import {
  TONE_DRILLS_KEY,
  applyToneMark,
  buildShadowItems,
  buildToneDrillItems,
  canRecordAudio,
  emptyToneDrillStats,
  formatDuration,
  loadToneDrillStats,
  recordToneDrillResult,
  saveToneDrillStats,
  selectRecorderMime,
  toneInfo,
  type ShadowItem,
  type ToneDrillItem,
  type ToneDrillStats,
  type ToneNumber,
  type VoiceLessonSource,
} from '../lib/voice-recorder.ts';

const LESSONS = [lesson17, lesson18] as unknown as VoiceLessonSource[];
const SHADOW_ITEMS = buildShadowItems(LESSONS);
const TONE_ITEMS = buildToneDrillItems(LESSONS);

type RubricValue = 'done' | 'close' | 'again';
type ActiveTab = 'shadow' | 'tone';
type MicPhase =
  | 'idle'
  | 'requesting'
  | 'countdown'
  | 'recording'
  | 'processing'
  | 'saved'
  | 'blocked'
  | 'unsupported';

function must<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing voice element ${selector}`);
  return element;
}

function readHelpPreferences(): {
  language: 'es' | 'en';
  hoverThresholdMs: number;
} {
  try {
    const settings = loadHelpSettings(localStorage);
    return {
      language: settings.language,
      hoverThresholdMs: settings.hoverThresholdMs,
    };
  } catch {
    return {
      language: DEFAULT_HELP_SETTINGS.language,
      hoverThresholdMs: DEFAULT_HELP_SETTINGS.hoverThresholdMs,
    };
  }
}

function readToneStats(): ToneDrillStats {
  try {
    return loadToneDrillStats(localStorage);
  } catch {
    return emptyToneDrillStats();
  }
}

function initVoice(root: HTMLElement): () => void {
  const sentenceEl = must<HTMLElement>(root, '#vc-sentence');
  const glossEl = must<HTMLElement>(root, '#vc-gloss');
  const shadowHeading = must<HTMLElement>(root, '#vc-shadow-heading');
  const nativeBadge = must<HTMLElement>(root, '#vc-native-badge');
  const playNativeButton = must<HTMLButtonElement>(root, '#vc-play-native');
  const nativeStatus = must<HTMLElement>(root, '#vc-native-status');
  const nativeSpeedButton = must<HTMLButtonElement>(root, '#vc-native-speed');
  const micState = must<HTMLElement>(root, '#vc-mic-state');
  const micText = must<HTMLElement>(root, '#vc-mic-text');
  const recStatus = must<HTMLElement>(root, '#vc-rec-status');
  const wave = must<HTMLElement>(root, '#vc-wave');
  const recordButton = must<HTMLButtonElement>(root, '#vc-record-button');
  const recTimer = must<HTMLElement>(root, '#vc-rec-timer');
  const takeCounter = must<HTMLElement>(root, '#vc-take-counter');
  const recoveredNotice = must<HTMLElement>(root, '#vc-recovered-notice');
  const recoveredText = must<HTMLElement>(root, '#vc-recovered-text');
  const recoveredPlay = must<HTMLButtonElement>(root, '#vc-recovered-play');
  const recoveredDelete = must<HTMLButtonElement>(root, '#vc-recovered-delete');
  const reviewBlock = must<HTMLElement>(root, '#vc-review-block');
  const takeLabel = must<HTMLElement>(root, '#vc-take-label');
  const playAButton = must<HTMLButtonElement>(root, '#vc-play-a');
  const playBButton = must<HTMLButtonElement>(root, '#vc-play-b');
  const playBothButton = must<HTMLButtonElement>(root, '#vc-play-both');
  const compareStatus = must<HTMLElement>(root, '#vc-compare-status');
  const retakeButton = must<HTMLButtonElement>(root, '#vc-retake-button');
  const deleteButton = must<HTMLButtonElement>(root, '#vc-delete-button');
  const savedNote = must<HTMLElement>(root, '#vc-saved-note');
  const sealRow = must<HTMLElement>(root, '#vc-seal-row');
  const footerHint = must<HTMLElement>(root, '#vc-footer-hint');
  const mainAction = must<HTMLButtonElement>(root, '#vc-main-action');
  const checkTexts = [0, 1, 2].map((index) =>
    must<HTMLElement>(root, `#vc-check-${index}`),
  );
  const rubricRows = Array.from(
    root.querySelectorAll<HTMLElement>('.vc-rubric-row'),
  );

  const tabShadow = must<HTMLButtonElement>(root, '#vc-tab-shadow');
  const tabTone = must<HTMLButtonElement>(root, '#vc-tab-tone');
  const tabList = must<HTMLElement>(root, '.tabs');
  const panelShadow = must<HTMLElement>(root, '#vc-panel-shadow');
  const panelTone = must<HTMLElement>(root, '#vc-panel-tone');

  const toneMeta = must<HTMLElement>(root, '#vc-tone-meta');
  const toneHanzi = must<HTMLElement>(root, '#vc-tone-hanzi');
  const toneBadge = must<HTMLElement>(root, '#vc-tone-badge');
  const playToneButton = must<HTMLButtonElement>(root, '#vc-play-tone');
  const toneStatus = must<HTMLElement>(root, '#vc-tone-status');
  const toneOptions = must<HTMLElement>(root, '#vc-tone-options');
  const toneFeedback = must<HTMLElement>(root, '#vc-tone-feedback');
  const toneFeedbackStatus = must<HTMLElement>(
    root,
    '#vc-tone-feedback-status',
  );
  const toneContourPath = must<SVGPathElement>(root, '#vc-tone-contour-path');
  const toneContourText = must<HTMLElement>(root, '#vc-tone-contour-text');
  const toneRule = must<HTMLElement>(root, '#vc-tone-rule');
  const toneRecord = must<HTMLElement>(root, '#vc-tone-record');

  const helpButton = must<HTMLButtonElement>(root, '#vc-help-button');
  const helpPanel = must<HTMLElement>(root, '#vc-help-panel');
  const helpClose = must<HTMLButtonElement>(root, '#vc-help-close');
  const helpHanzi = must<HTMLElement>(root, '#vc-help-hanzi');
  const helpPinyin = must<HTMLElement>(root, '#vc-help-pinyin');
  const helpGloss = must<HTMLElement>(root, '#vc-help-gloss');
  const helpEs = must<HTMLButtonElement>(root, '#vc-help-es');
  const helpEn = must<HTMLButtonElement>(root, '#vc-help-en');

  const WAVE_BARS = 18;
  const bars: HTMLElement[] = [];
  for (let i = 0; i < WAVE_BARS; i += 1) {
    const bar = document.createElement('span');
    bar.className = 'vc-wave-bar';
    wave.append(bar);
    bars.push(bar);
  }

  const helpPrefs = readHelpPreferences();
  let helpLang: 'es' | 'en' = helpPrefs.language;
  const hoverThresholdMs = helpPrefs.hoverThresholdMs;
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let activeTab: ActiveTab = 'shadow';
  let shadowIndex = 0;
  let currentShadow: ShadowItem | null = SHADOW_ITEMS[0] ?? null;
  let toneIndex = 0;
  let currentTone: ToneDrillItem | null = TONE_ITEMS[0] ?? null;
  let toneStats = readToneStats();

  let nativeSpeed = 1;
  let nativeReplays = 0;
  let shadowNativeAvailable = false;
  let shadowAudioToken = 0;
  const probeCache = new Map<string, Promise<boolean>>();

  let toneNativeAvailable = false;
  let toneAudioToken = 0;
  let toneReplays = 0;
  let toneAnswered = false;
  let toneSelected: ToneNumber | null = null;

  let phase: MicPhase = 'idle';
  let flowToken = 0;
  let mediaStream: MediaStream | null = null;
  let mediaRecorder: MediaRecorder | null = null;
  let recorderMime: string | null = null;
  let chunks: Blob[] = [];
  let stopReason: 'manual' | 'auto' | 'interrupted' = 'manual';
  let recordStartedAt = 0;
  let countdownTimer: number | null = null;
  let recordTimer: number | null = null;
  let audioContext: AudioContext | null = null;
  let streamSource: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;
  let analyserData: Uint8Array | null = null;

  let take: { url: string; durationMs: number; number: number } | null = null;
  let recovered: { url: string; durationMs: number } | null = null;
  let takeCounterValue = 0;
  let saved = false;
  let rubric: [RubricValue | null, RubricValue | null, RubricValue | null] = [
    null,
    null,
    null,
  ];

  let activeAudio: HTMLAudioElement | null = null;
  let activeAudioInterrupt: (() => void) | null = null;
  let helpTrigger: HTMLElement | null = null;
  let helpLongTimer: number | null = null;

  function stopAudio(): void {
    if (activeAudio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      try {
        activeAudio.pause();
      } catch {
        // Ignore pause failures on detached audio elements.
      }
      activeAudio = null;
    }
    const interrupt = activeAudioInterrupt;
    activeAudioInterrupt = null;
    interrupt?.();
  }

  function playAudioUrl(
    url: string,
    options: {
      rate?: number;
      onEnded?: () => void;
      onError?: () => void;
      onInterrupted?: () => void;
    },
  ): void {
    stopAudio();
    const audio = new Audio(url);
    audio.playbackRate = options.rate ?? 1;
    activeAudio = audio;
    activeAudioInterrupt = options.onInterrupted ?? null;
    const clear = (): void => {
      if (activeAudio === audio) {
        activeAudio = null;
        activeAudioInterrupt = null;
      }
    };
    audio.onended = () => {
      if (activeAudio !== audio) return;
      clear();
      options.onEnded?.();
    };
    audio.onerror = () => {
      if (activeAudio !== audio) return;
      clear();
      options.onError?.();
    };
    void audio.play().catch(() => {
      if (activeAudio !== audio) return;
      clear();
      options.onError?.();
    });
  }

  function probeOnce(audioRef: string): Promise<boolean> {
    const cached = probeCache.get(audioRef);
    if (cached) return cached;
    const pending = probeAudio(`/audio/${audioRef}`).catch(() => false);
    probeCache.set(audioRef, pending);
    return pending;
  }

  function setMicState(state: string, text: string): void {
    micState.setAttribute('data-state', state);
    micText.textContent = text;
  }

  function clearTimers(): void {
    if (countdownTimer !== null) {
      window.clearInterval(countdownTimer);
      countdownTimer = null;
    }
    if (recordTimer !== null) {
      window.clearInterval(recordTimer);
      recordTimer = null;
    }
  }

  function resetWave(): void {
    wave.classList.remove('recording');
    for (const bar of bars) {
      bar.style.height = '4px';
    }
  }

  function drawWave(elapsedMs: number): void {
    if (reduceMotion) {
      for (let i = 0; i < bars.length; i += 1) {
        const height = 8 + ((i * 7) % 18);
        bars[i].style.height = `${height}px`;
      }
      return;
    }
    if (analyser && analyserData) {
      analyser.getByteFrequencyData(analyserData);
      for (let i = 0; i < bars.length; i += 1) {
        const value = analyserData[i % analyserData.length] ?? 0;
        const height = 4 + Math.round((value / 255) * 30);
        bars[i].style.height = `${height}px`;
      }
      return;
    }
    for (let i = 0; i < bars.length; i += 1) {
      const height =
        4 + Math.round(Math.abs(Math.sin(elapsedMs / 180 + i * 0.8)) * 28);
      bars[i].style.height = `${height}px`;
    }
  }

  function releaseStream(): void {
    if (mediaStream) {
      for (const track of mediaStream.getTracks()) track.stop();
      mediaStream = null;
    }
  }

  function closeAudioGraph(): void {
    if (streamSource) {
      try {
        streamSource.disconnect();
      } catch {
        // Ignore disconnect failures after teardown.
      }
      streamSource = null;
    }
    analyser = null;
    analyserData = null;
    if (audioContext) {
      const context = audioContext;
      audioContext = null;
      void context.close().catch(() => {});
    }
  }

  function setupAnalyser(): void {
    try {
      const AudioCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor || !mediaStream) return;
      audioContext = new AudioCtor();
      const source = audioContext.createMediaStreamSource(mediaStream);
      const node = audioContext.createAnalyser();
      node.fftSize = 64;
      source.connect(node);
      streamSource = source;
      analyser = node;
      analyserData = new Uint8Array(node.frequencyBinCount);
    } catch {
      closeAudioGraph();
    }
  }

  function recordingSupported(): boolean {
    const hasRecorder = typeof window.MediaRecorder === 'function';
    const hasGetUserMedia =
      typeof navigator.mediaDevices?.getUserMedia === 'function';
    return canRecordAudio(hasRecorder, hasGetUserMedia);
  }

  function applyUnsupportedState(): void {
    phase = 'unsupported';
    recordButton.disabled = true;
    recordButton.textContent = '录音不可用';
    setMicState('unsupported', '麦克风：不可用 · 此浏览器不支持录音');
    recStatus.textContent =
      '此浏览器不支持录音；仍可听原声与做声调听辨。';
    updateFooter();
  }

  function renderRubric(): void {
    for (const row of rubricRows) {
      const index = Number(row.dataset.check);
      const value = rubric[index] ?? null;
      const buttons = Array.from(
        row.querySelectorAll<HTMLButtonElement>('.vc-rubric-btn'),
      );
      for (const button of buttons) {
        const pressed = button.dataset.value === value;
        button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
        button.disabled = !take || saved || phase === 'unsupported';
      }
    }
  }

  function rubricComplete(): boolean {
    return rubric.every((value) => value !== null);
  }

  function updateReviewAvailability(): void {
    const hasTake = take !== null;
    playAButton.disabled = !hasTake || !shadowNativeAvailable;
    playBButton.disabled = !hasTake;
    playBothButton.disabled = !hasTake || !shadowNativeAvailable;
    deleteButton.disabled = !hasTake;
    retakeButton.disabled =
      phase === 'processing' ||
      phase === 'recording' ||
      phase === 'requesting' ||
      phase === 'countdown' ||
      phase === 'unsupported';
  }

  function updateFooter(): void {
    if (activeTab === 'tone') {
      if (!currentTone) {
        footerHint.textContent = '没有带音频的声调词条。';
        mainAction.textContent = '暂无声调练习';
        mainAction.disabled = true;
      } else if (!toneAnswered) {
        footerHint.textContent = '先听录音，再选一个声调。';
        mainAction.textContent = '先选一个声调';
        mainAction.disabled = true;
      } else {
        footerHint.textContent = '看声调走势与规则，再进入下一组。';
        mainAction.textContent = '下一组';
        mainAction.disabled = false;
      }
      return;
    }

    if (!currentShadow) {
      footerHint.textContent = '没有可用的跟读内容。';
      mainAction.textContent = '暂无跟读内容';
      mainAction.disabled = true;
      return;
    }

    if (!take) {
      footerHint.textContent = '先听原声，再录一次并完成 3 项自评。';
      mainAction.textContent = '先完成一次录音';
      mainAction.disabled = true;
    } else if (!rubricComplete()) {
      footerHint.textContent = '对比 A/B 后，完成 3 项具体自评。';
      mainAction.textContent = '先完成 3 项自评';
      mainAction.disabled = true;
    } else if (!saved) {
      footerHint.textContent = '自评完成；不会生成发音分数。';
      mainAction.textContent = '完成本次跟读';
      mainAction.disabled = false;
    } else {
      footerHint.textContent = '已记录；继续下一条。';
      mainAction.textContent = '下一条';
      mainAction.disabled = false;
    }
  }

  function glossFor(
    item: ShadowItem | ToneDrillItem | null,
  ): string {
    if (!item) return '';
    if (helpLang === 'en') {
      if ('glossEn' in item && item.glossEn) return item.glossEn;
      return 'glossEs' in item && item.glossEs ? item.glossEs : '';
    }
    if ('glossEs' in item && item.glossEs) return item.glossEs;
    return 'glossEn' in item && item.glossEn ? item.glossEn : '';
  }

  function updateShadowGloss(): void {
    if (!currentShadow) {
      glossEl.textContent = '';
      return;
    }
    glossEl.textContent = glossFor(currentShadow);
    glossEl.setAttribute('lang', helpLang === 'en' ? 'en' : 'es');
  }

  function helpItem(): ShadowItem | ToneDrillItem | null {
    return activeTab === 'tone' ? currentTone : currentShadow;
  }

  function renderHelpPanel(): void {
    const item = helpItem();
    helpHanzi.textContent = item?.hanzi ?? '';
    helpPinyin.textContent = item?.pinyin ?? '';
    const gloss = glossFor(item);
    helpGloss.textContent = gloss || '—';
    helpGloss.setAttribute('lang', helpLang === 'en' ? 'en' : 'es');
    helpEs.setAttribute('aria-pressed', helpLang === 'es' ? 'true' : 'false');
    helpEn.setAttribute('aria-pressed', helpLang === 'en' ? 'true' : 'false');
  }

  function clearHelpTimer(): void {
    if (helpLongTimer !== null) {
      window.clearTimeout(helpLongTimer);
      helpLongTimer = null;
    }
  }

  function openHelp(trigger: HTMLElement | null): void {
    clearHelpTimer();
    helpTrigger = trigger;
    renderHelpPanel();
    helpPanel.hidden = false;
    helpClose.focus();
  }

  function closeHelp(): void {
    if (helpPanel.hidden) return;
    helpPanel.hidden = true;
    if (helpTrigger) {
      const trigger = helpTrigger;
      helpTrigger = null;
      if (trigger.isConnected) trigger.focus();
    }
  }

  function resetRecordingUi(): void {
    stopAudio();
    clearTimers();
    releaseStream();
    closeAudioGraph();
    resetWave();
    takeCounterValue = 0;
    if (take) {
      URL.revokeObjectURL(take.url);
      take = null;
    }
    if (recovered) {
      URL.revokeObjectURL(recovered.url);
      recovered = null;
    }
    recoveredNotice.hidden = true;
    saved = false;
    rubric = [null, null, null];
    savedNote.hidden = true;
    savedNote.textContent = '';
    sealRow.hidden = true;
    reviewBlock.hidden = true;
    compareStatus.textContent = '先分别听，再连续对比声调与节奏。';
    recTimer.textContent = '0:00';
    takeCounter.textContent = '第 1 次';
    recordButton.textContent = '● 开始录音';
    recordButton.disabled = false;
    if (recordingSupported()) {
      phase = 'idle';
      setMicState('idle', '麦克风：待命 · 首次录音请求权限');
      recStatus.textContent = '按下开始，3 秒倒计时后录音（最长 10 秒）。';
    } else {
      applyUnsupportedState();
    }
    renderRubric();
    updateReviewAvailability();
  }

  function refreshShadowNative(): void {
    const item = currentShadow;
    const token = ++shadowAudioToken;
    shadowNativeAvailable = false;
    playNativeButton.disabled = true;
    nativeStatus.textContent = '检查原声…';
    nativeBadge.textContent = '检查原声…';
    updateReviewAvailability();
    if (!item) {
      nativeBadge.textContent = '无内容';
      nativeStatus.textContent = '没有可用的跟读内容';
      return;
    }
    void probeOnce(item.audioRef).then((ok) => {
      if (token !== shadowAudioToken || currentShadow !== item) return;
      shadowNativeAvailable = ok;
      if (ok) {
        nativeBadge.textContent = '原声就绪';
        nativeStatus.textContent = '已播 0 次';
        playNativeButton.disabled = false;
      } else {
        nativeBadge.textContent = '原声不可用';
        nativeStatus.textContent = '原声不可用（离线未缓存）';
        playNativeButton.disabled = true;
      }
      updateReviewAvailability();
    });
  }

  function renderShadowItem(resetSession: boolean): void {
    if (resetSession) resetRecordingUi();
    currentShadow = SHADOW_ITEMS[shadowIndex] ?? null;
    if (!currentShadow) {
      shadowHeading.textContent = '跟读对比';
      sentenceEl.textContent = '没有可用的跟读内容';
      updateShadowGloss();
      for (const check of checkTexts) check.textContent = '';
      refreshShadowNative();
      updateFooter();
      return;
    }
    shadowHeading.textContent = `跟读对比 · 第 ${shadowIndex + 1} 条`;
    sentenceEl.textContent = currentShadow.hanzi;
    updateShadowGloss();
    for (let i = 0; i < 3; i += 1) {
      checkTexts[i].textContent = currentShadow.checks[i] ?? '';
    }
    nativeReplays = 0;
    renderHelpPanel();
    refreshShadowNative();
    renderRubric();
    updateFooter();
  }

  function beginRecordingFlow(): void {
    if (!recordingSupported()) {
      applyUnsupportedState();
      return;
    }
    stopAudio();
    clearTimers();
    releaseStream();
    closeAudioGraph();
    const token = ++flowToken;
    phase = 'requesting';
    recordButton.disabled = true;
    recordButton.textContent = '请求权限…';
    setMicState('requesting', '麦克风：请求权限…');
    recStatus.textContent = '正在请求麦克风权限…';
    updateFooter();

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (token !== flowToken || phase !== 'requesting') {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        mediaStream = stream;
        phase = 'countdown';
        recordButton.disabled = false;
        recordButton.textContent = '取消倒计时';
        setMicState('countdown', '麦克风：权限已允许 · 准备中（倒计时）');
        let count = 3;
        recStatus.textContent = `准备… ${count}`;
        countdownTimer = window.setInterval(() => {
          count -= 1;
          if (count <= 0) {
            if (countdownTimer !== null) {
              window.clearInterval(countdownTimer);
              countdownTimer = null;
            }
            startRecording(token);
            return;
          }
          recStatus.textContent = `准备… ${count}`;
        }, 1000);
        updateFooter();
      })
      .catch((error: unknown) => {
        if (token !== flowToken) return;
        flowToken += 1;
        clearTimers();
        releaseStream();
        closeAudioGraph();
        phase = 'blocked';
        const name =
          (error as { name?: string } | null)?.name ?? '';
        let message = '';
        if (
          name === 'NotAllowedError' ||
          name === 'PermissionDeniedError' ||
          name === 'SecurityError'
        ) {
          message = '麦克风权限被拒绝：仍可听原声与做声调听辨。';
        } else if (
          name === 'NotFoundError' ||
          name === 'DevicesNotFoundError'
        ) {
          message = '未找到麦克风：仍可听原声与做声调听辨。';
        } else if (
          name === 'NotReadableError' ||
          name === 'TrackStartError'
        ) {
          message = '麦克风无法使用（可能被其他应用占用）：仍可听原声与做声调听辨。';
        } else {
          const detail =
            error instanceof Error && error.message
              ? `：${error.message}`
              : '';
          message = `无法使用麦克风${detail}；仍可听原声与做声调听辨。`;
        }
        recordButton.disabled = false;
        recordButton.textContent = '● 重试录音';
        setMicState('blocked', '麦克风：不可用');
        recStatus.textContent = message;
        updateFooter();
      });
  }

  function abortStart(message: string): void {
    flowToken += 1;
    clearTimers();
    releaseStream();
    closeAudioGraph();
    resetWave();
    phase = 'idle';
    recordButton.disabled = false;
    recordButton.textContent = '● 开始录音';
    setMicState('idle', '麦克风：待命 · 首次录音请求权限');
    recStatus.textContent = message;
    updateFooter();
  }

  function startRecording(token: number): void {
    if (token !== flowToken || phase !== 'countdown' || !mediaStream) return;
    const RecorderCtor = window.MediaRecorder;
    const mimeType =
      typeof RecorderCtor.isTypeSupported === 'function'
        ? selectRecorderMime((mime) => RecorderCtor.isTypeSupported(mime))
        : null;
    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new RecorderCtor(mediaStream, { mimeType })
        : new RecorderCtor(mediaStream);
    } catch {
      try {
        recorder = new RecorderCtor(mediaStream);
      } catch {
        abortStart('无法开始录音；仍可听原声与做声调听辨。');
        return;
      }
    }
    mediaRecorder = recorder;
    recorderMime = mimeType;
    chunks = [];
    stopReason = 'manual';
    recordStartedAt = performance.now();
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => {
      if (phase === 'recording') stopRecording('manual');
    };
    recorder.onstop = () => {
      finalizeTake();
    };

    phase = 'recording';
    recordButton.disabled = false;
    recordButton.textContent = '■ 停止录音';
    setMicState('recording', '麦克风：录音中');
    recStatus.textContent = `录音中… 说：${currentShadow?.hanzi ?? ''}`;
    wave.classList.add('recording');
    recTimer.textContent = '0:00';
    setupAnalyser();
    drawWave(0);
    recordTimer = window.setInterval(() => {
      const elapsed = performance.now() - recordStartedAt;
      recTimer.textContent = formatDuration(elapsed);
      if (!reduceMotion) drawWave(elapsed);
      if (elapsed >= 10000) stopRecording('auto');
    }, 100);
    try {
      recorder.start(1000);
    } catch {
      mediaRecorder = null;
      abortStart('无法开始录音；仍可听原声与做声调听辨。');
      return;
    }
    updateFooter();
  }

  function stopRecording(reason: 'manual' | 'auto' | 'interrupted'): void {
    if (phase !== 'recording') return;
    stopReason = reason;
    if (recordTimer !== null) {
      window.clearInterval(recordTimer);
      recordTimer = null;
    }
    phase = 'processing';
    wave.classList.remove('recording');
    recordButton.disabled = true;
    recordButton.textContent = '保存中…';
    setMicState('countdown', '麦克风：处理片段…');
    recStatus.textContent =
      reason === 'interrupted' ? '录音被中断，正在保存片段…' : '保存中…';
    updateReviewAvailability();
    updateFooter();

    const recorder = mediaRecorder;
    if (!recorder || recorder.state === 'inactive') {
      finalizeTake();
      return;
    }
    if (reason === 'interrupted') {
      try {
        recorder.requestData();
      } catch {
        // Some implementations only flush data on stop().
      }
    }
    try {
      recorder.stop();
    } catch {
      finalizeTake();
    }
  }

  function finalizeTake(): void {
    if (phase !== 'processing') return;
    const reason = stopReason;
    stopReason = 'manual';
    const recorder = mediaRecorder;
    mediaRecorder = null;
    clearTimers();
    releaseStream();
    closeAudioGraph();
    const mime = recorder?.mimeType || recorderMime || 'audio/webm';
    const blob = new Blob(chunks, { type: mime });
    chunks = [];
    const durationMs = Math.max(
      0,
      Math.round(performance.now() - recordStartedAt),
    );
    resetWave();

    if (blob.size === 0) {
      phase = 'idle';
      recordButton.disabled = false;
      recordButton.textContent = '● 开始录音';
      setMicState('idle', '麦克风：待命 · 首次录音请求权限');
      recStatus.textContent =
        reason === 'interrupted'
          ? '中断的录音没有可用声音，已丢弃。'
          : '没有录到声音，请重试。';
      recTimer.textContent = '0:00';
      updateReviewAvailability();
      updateFooter();
      return;
    }

    const url = URL.createObjectURL(blob);
    if (reason === 'interrupted') {
      if (recovered) URL.revokeObjectURL(recovered.url);
      recovered = { url, durationMs };
      recoveredText.textContent = `↺ 已恢复上次中断的录音（${formatDuration(durationMs)} · 麦克风被中断）`;
      recoveredNotice.hidden = false;
      phase = 'idle';
      recordButton.disabled = false;
      recordButton.textContent = take ? '↻ 重录' : '● 开始录音';
      setMicState('idle', '麦克风：待命 · 首次录音请求权限');
      recStatus.textContent = '已恢复中断的录音片段，可试听或删除。';
      recTimer.textContent = formatDuration(durationMs);
      updateReviewAvailability();
      updateFooter();
      return;
    }

    if (recovered) {
      URL.revokeObjectURL(recovered.url);
      recovered = null;
      recoveredNotice.hidden = true;
    }
    if (take) URL.revokeObjectURL(take.url);
    takeCounterValue += 1;
    take = { url, durationMs, number: takeCounterValue };
    saved = false;
    rubric = [null, null, null];
    phase = 'saved';
    recordButton.disabled = false;
    recordButton.textContent = '↻ 重录';
    takeCounter.textContent = `第 ${takeCounterValue} 次`;
    recTimer.textContent = formatDuration(durationMs);
    setMicState('saved', '麦克风：已停止 · 片段保存在本页');
    recStatus.textContent = `已保存第 ${takeCounterValue} 次录音（${formatDuration(durationMs)}）。`;
    takeLabel.textContent = `我的录音 · 第 ${takeCounterValue} 次 · ${formatDuration(durationMs)}`;
    compareStatus.textContent = '先分别听，再连续对比声调与节奏。';
    reviewBlock.hidden = false;
    savedNote.hidden = true;
    savedNote.textContent = '';
    sealRow.hidden = true;
    renderRubric();
    updateReviewAvailability();
    updateFooter();
  }

  function cancelPreflight(): void {
    flowToken += 1;
    clearTimers();
    releaseStream();
    closeAudioGraph();
    resetWave();
    phase = 'idle';
    recordButton.disabled = false;
    recordButton.textContent = '● 开始录音';
    setMicState('idle', '麦克风：待命 · 首次录音请求权限');
    recStatus.textContent = '已取消录音，可以重新开始。';
    updateReviewAvailability();
    updateFooter();
  }

  function clearTakeForNewRecording(): void {
    stopAudio();
    if (take) {
      URL.revokeObjectURL(take.url);
      take = null;
    }
    saved = false;
    rubric = [null, null, null];
    savedNote.hidden = true;
    savedNote.textContent = '';
    sealRow.hidden = true;
    reviewBlock.hidden = true;
    compareStatus.textContent = '先分别听，再连续对比声调与节奏。';
    renderRubric();
    updateReviewAvailability();
  }

  function deleteTake(): void {
    clearTakeForNewRecording();
    clearTimers();
    releaseStream();
    closeAudioGraph();
    resetWave();
    phase = 'idle';
    recordButton.disabled = false;
    recordButton.textContent = '● 开始录音';
    setMicState('idle', '麦克风：待命 · 首次录音请求权限');
    recStatus.textContent = '本次录音已删除，可以重新录。';
    recTimer.textContent = '0:00';
    updateReviewAvailability();
    updateFooter();
  }

  function refreshToneNative(): void {
    const item = currentTone;
    const token = ++toneAudioToken;
    toneNativeAvailable = false;
    playToneButton.disabled = true;
    toneStatus.textContent = '检查原声…';
    toneBadge.textContent = '检查原声…';
    if (!item) {
      toneBadge.textContent = '无内容';
      toneStatus.textContent = '没有带音频的声调词条。';
      return;
    }
    void probeOnce(item.audioRef).then((ok) => {
      if (token !== toneAudioToken || currentTone !== item) return;
      toneNativeAvailable = ok;
      if (ok) {
        toneBadge.textContent = '原声就绪';
        toneStatus.textContent = '已播 0 次';
        playToneButton.disabled = false;
      } else {
        toneBadge.textContent = '原声不可用';
        toneStatus.textContent = '原声不可用（离线未缓存）';
        playToneButton.disabled = true;
      }
    });
  }

  function createToneOption(
    tone: ToneNumber,
    item: ToneDrillItem,
  ): HTMLButtonElement {
    const info = toneInfo(tone);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'vc-tone-option';
    button.dataset.tone = String(tone);
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-disabled', 'false');

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 40 14');
    svg.setAttribute('width', '44');
    svg.setAttribute('height', '16');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'path',
    );
    path.setAttribute('d', info.contourPath);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    svg.append(path);

    const label = document.createElement('span');
    label.className = 'vc-tone-label';
    label.textContent = `${info.name} · ${applyToneMark(item.basePinyin, tone)}`;
    const detail = document.createElement('span');
    detail.className = 'vc-tone-detail';
    detail.textContent = info.contourName;
    const mark = document.createElement('span');
    mark.className = 'vc-tone-mark';

    button.append(svg, label, detail, mark);
    button.addEventListener('click', () => {
      chooseTone(tone);
    });
    return button;
  }

  function renderToneItem(): void {
    stopAudio();
    const item = TONE_ITEMS[toneIndex] ?? null;
    currentTone = item;
    toneAnswered = false;
    toneSelected = null;
    toneReplays = 0;
    toneFeedback.hidden = true;
    toneFeedbackStatus.textContent = '';
    toneFeedbackStatus.className = 'status-line';
    toneRule.textContent = '';
    toneRecord.textContent = '';
    toneOptions.replaceChildren();
    playToneButton.textContent = '▶ 播放录音';
    if (!item) {
      toneMeta.textContent = '声调听辨';
      toneHanzi.textContent = '';
      refreshToneNative();
      updateFooter();
      return;
    }
    toneMeta.textContent = `声调听辨 · 第 ${toneIndex + 1} / ${TONE_ITEMS.length} 条`;
    toneHanzi.textContent = item.hanzi;
    for (const tone of [1, 2, 3, 4] as const) {
      toneOptions.append(createToneOption(tone, item));
    }
    renderHelpPanel();
    refreshToneNative();
    updateFooter();
  }

  function chooseTone(selected: ToneNumber): void {
    if (toneAnswered || !currentTone) return;
    const item = currentTone;
    toneAnswered = true;
    toneSelected = selected;
    const correct = selected === item.tone;
    const targetInfo = toneInfo(item.tone);
    const chosenInfo = toneInfo(selected);

    toneStats = recordToneDrillResult(toneStats, item.tone, selected);
    try {
      saveToneDrillStats(localStorage, toneStats, TONE_DRILLS_KEY);
    } catch {
      // The drill still works if local storage is unavailable.
    }

    const buttons = Array.from(
      toneOptions.querySelectorAll<HTMLButtonElement>('.vc-tone-option'),
    );
    for (const button of buttons) {
      const tone = Number(button.dataset.tone) as ToneNumber;
      const mark = button.querySelector<HTMLElement>('.vc-tone-mark');
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute(
        'aria-pressed',
        tone === selected ? 'true' : 'false',
      );
      button.classList.remove('correct', 'wrong');
      if (mark) mark.textContent = '';
      if (tone === item.tone) {
        button.classList.add('correct');
        if (mark) mark.textContent = '✓ 正确声调';
      } else if (tone === selected) {
        button.classList.add('wrong');
        if (mark) mark.textContent = '✕ 你的选择';
      }
    }

    toneFeedback.hidden = false;
    toneFeedbackStatus.className = `status-line ${correct ? 'correct' : 'wrong'}`;
    toneFeedbackStatus.textContent = correct
      ? `✓ 对了：${targetInfo.name} ${item.pinyin}（${item.hanzi}）`
      : `✕ 再听一次：录音是${targetInfo.name} ${item.pinyin}（${item.hanzi}），你选了${chosenInfo.name}。`;
    toneContourPath.setAttribute('d', targetInfo.contourPath);
    toneContourText.textContent = `${targetInfo.name} · ${targetInfo.contourName}`;
    toneRule.textContent = `规则：${targetInfo.rule}`;
    toneRecord.textContent = `本机记录：${correct ? '✓ 选对' : '✕ 选错'} · 仅统计听辨选择，不是发音分数。`;
    updateFooter();
  }

  function switchTab(name: ActiveTab): void {
    if (activeTab === name) return;
    activeTab = name;
    stopAudio();
    clearHelpTimer();
    const isShadow = name === 'shadow';
    tabShadow.setAttribute('aria-selected', isShadow ? 'true' : 'false');
    tabTone.setAttribute('aria-selected', isShadow ? 'false' : 'true');
    tabShadow.tabIndex = isShadow ? 0 : -1;
    tabTone.tabIndex = isShadow ? -1 : 0;
    panelShadow.hidden = !isShadow;
    panelTone.hidden = isShadow;
    updateFooter();
  }

  function playNative(): void {
    if (!currentShadow || !shadowNativeAvailable) {
      nativeStatus.textContent = '原声不可用（离线未缓存）。';
      return;
    }
    nativeReplays += 1;
    playNativeButton.textContent = '播放中…';
    nativeStatus.textContent = '播放中…';
    playAudioUrl(`/audio/${currentShadow.audioRef}`, {
      rate: nativeSpeed,
      onEnded: () => {
        playNativeButton.textContent = '▶ 再听原声';
        nativeStatus.textContent = `已播 ${nativeReplays} 次`;
      },
      onError: () => {
        playNativeButton.textContent = '▶ 听原声';
        nativeStatus.textContent = '原声播放失败';
      },
      onInterrupted: () => {
        playNativeButton.textContent = '▶ 听原声';
        nativeStatus.textContent = `已播 ${nativeReplays} 次`;
      },
    });
  }

  function playTone(): void {
    if (!currentTone || !toneNativeAvailable) {
      toneStatus.textContent = '原声不可用（离线未缓存）。';
      return;
    }
    toneReplays += 1;
    playToneButton.textContent = '播放中…';
    toneStatus.textContent = `播放中 · ${currentTone.hanzi} · 已播 ${toneReplays} 次`;
    playAudioUrl(`/audio/${currentTone.audioRef}`, {
      onEnded: () => {
        playToneButton.textContent = '▶ 再播一次';
        toneStatus.textContent = `播放结束 · 已播 ${toneReplays} 次`;
      },
      onError: () => {
        playToneButton.textContent = '▶ 播放录音';
        toneStatus.textContent = '原声播放失败';
      },
      onInterrupted: () => {
        playToneButton.textContent = '▶ 播放录音';
        toneStatus.textContent = `已播 ${toneReplays} 次`;
      },
    });
  }

  function resetCompareButtons(): void {
    playAButton.textContent = '▶ 播放';
    playBButton.textContent = '▶ 播放';
    playBothButton.textContent = '⇄ 连续对比 A→B';
  }

  function playCompare(kind: 'A' | 'B' | 'both'): void {
    if (!take || !currentShadow) return;
    if (kind !== 'B' && !shadowNativeAvailable) {
      compareStatus.textContent = '原声不可用（离线未缓存）。';
      return;
    }
    if (kind === 'A') {
      compareStatus.textContent = '播放中：A 原声…';
      playAButton.textContent = '播放中…';
      playAudioUrl(`/audio/${currentShadow.audioRef}`, {
        rate: nativeSpeed,
        onEnded: () => {
          resetCompareButtons();
          compareStatus.textContent = '播放结束：A 原声。';
        },
        onError: () => {
          resetCompareButtons();
          compareStatus.textContent = '原声播放失败。';
        },
        onInterrupted: () => {
          resetCompareButtons();
          compareStatus.textContent = 'A 原声已停止。';
        },
      });
      return;
    }
    if (kind === 'B') {
      compareStatus.textContent = `播放中：B 我的录音（第 ${take.number} 次，${formatDuration(take.durationMs)}）…`;
      playBButton.textContent = '播放中…';
      playAudioUrl(take.url, {
        onEnded: () => {
          resetCompareButtons();
          compareStatus.textContent = '播放结束：B 我的录音。';
        },
        onError: () => {
          resetCompareButtons();
          compareStatus.textContent = '无法播放我的录音。';
        },
        onInterrupted: () => {
          resetCompareButtons();
          compareStatus.textContent = 'B 我的录音已停止。';
        },
      });
      return;
    }

    compareStatus.textContent = '连续对比：A 原声 → B 我的录音…';
    playBothButton.textContent = '对比中…';
    playAudioUrl(`/audio/${currentShadow.audioRef}`, {
      rate: nativeSpeed,
      onEnded: () => {
        if (!take) {
          resetCompareButtons();
          compareStatus.textContent = '我的录音已删除。';
          return;
        }
        compareStatus.textContent = '连续对比：正在播放 B 我的录音…';
        playAudioUrl(take.url, {
          onEnded: () => {
            resetCompareButtons();
            compareStatus.textContent =
              '对比结束：注意声调、节奏与音节，再勾选 3 项自评。';
          },
          onError: () => {
            resetCompareButtons();
            compareStatus.textContent = '无法播放我的录音。';
          },
          onInterrupted: () => {
            resetCompareButtons();
            compareStatus.textContent = '连续对比已停止。';
          },
        });
      },
      onError: () => {
        resetCompareButtons();
        compareStatus.textContent = '原声播放失败。';
      },
      onInterrupted: () => {
        resetCompareButtons();
        compareStatus.textContent = '连续对比已停止。';
      },
    });
  }

  function handleMainAction(): void {
    if (activeTab === 'tone') {
      if (!toneAnswered) return;
      if (TONE_ITEMS.length === 0) return;
      toneIndex = (toneIndex + 1) % TONE_ITEMS.length;
      renderToneItem();
      return;
    }
    if (!take || !rubricComplete() || !currentShadow) return;
    if (!saved) {
      saved = true;
      const done = rubric.filter((value) => value === 'done').length;
      const close = rubric.filter((value) => value === 'close').length;
      const again = 3 - done - close;
      savedNote.textContent = `✓ 已保存：跟读 1 次 · 自评 ${done} 项做到、${close} 项接近、${again} 项再练 · 未打分（本应用不评价发音；录音仅在本页）。`;
      savedNote.hidden = false;
      sealRow.hidden = false;
      renderRubric();
      updateReviewAvailability();
      updateFooter();
      return;
    }
    if (SHADOW_ITEMS.length === 0) return;
    shadowIndex = (shadowIndex + 1) % SHADOW_ITEMS.length;
    renderShadowItem(true);
  }

  const onVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden' && phase === 'recording') {
      stopRecording('interrupted');
    }
  };

  const onPageHide = (): void => {
    if (phase === 'recording') {
      stopRecording('interrupted');
    } else if (phase === 'requesting' || phase === 'countdown') {
      cancelPreflight();
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || helpPanel.hidden) return;
    event.preventDefault();
    closeHelp();
  };

  recordButton.addEventListener('click', () => {
    if (phase === 'recording') {
      stopRecording('manual');
      return;
    }
    if (phase === 'requesting' || phase === 'countdown') {
      cancelPreflight();
      return;
    }
    if (phase === 'processing' || phase === 'unsupported') return;
    if (phase === 'saved') {
      clearTakeForNewRecording();
      beginRecordingFlow();
      return;
    }
    if (take) clearTakeForNewRecording();
    beginRecordingFlow();
  });

  retakeButton.addEventListener('click', () => {
    if (
      phase === 'requesting' ||
      phase === 'countdown' ||
      phase === 'recording' ||
      phase === 'processing' ||
      phase === 'unsupported'
    ) {
      return;
    }
    clearTakeForNewRecording();
    beginRecordingFlow();
  });

  deleteButton.addEventListener('click', () => {
    if (!take) return;
    deleteTake();
  });

  recoveredPlay.addEventListener('click', () => {
    if (!recovered) return;
    recStatus.textContent = `播放中：恢复的录音（${formatDuration(recovered.durationMs)}）…`;
    playAudioUrl(recovered.url, {
      onEnded: () => {
        recStatus.textContent = '播放结束：恢复的录音。';
      },
      onError: () => {
        recStatus.textContent = '无法播放恢复的录音。';
      },
      onInterrupted: () => {
        recStatus.textContent = '恢复的录音已停止。';
      },
    });
  });

  recoveredDelete.addEventListener('click', () => {
    if (recovered) {
      URL.revokeObjectURL(recovered.url);
      recovered = null;
    }
    recoveredNotice.hidden = true;
    recStatus.textContent = '已删除恢复的录音片段。';
  });

  playNativeButton.addEventListener('click', playNative);
  nativeSpeedButton.addEventListener('click', () => {
    nativeSpeed = nativeSpeed === 1 ? 0.8 : 1;
    nativeSpeedButton.textContent = `${nativeSpeed}×`;
    nativeSpeedButton.setAttribute(
      'aria-pressed',
      nativeSpeed === 0.8 ? 'true' : 'false',
    );
  });
  playAButton.addEventListener('click', () => playCompare('A'));
  playBButton.addEventListener('click', () => playCompare('B'));
  playBothButton.addEventListener('click', () => playCompare('both'));
  playToneButton.addEventListener('click', playTone);

  for (const row of rubricRows) {
    const buttons = Array.from(
      row.querySelectorAll<HTMLButtonElement>('.vc-rubric-btn'),
    );
    for (const button of buttons) {
      button.addEventListener('click', () => {
        if (!take || saved) return;
        const index = Number(row.dataset.check);
        const value = button.dataset.value as RubricValue | undefined;
        if (
          index < 0 ||
          index > 2 ||
          (value !== 'done' && value !== 'close' && value !== 'again')
        ) {
          return;
        }
        rubric[index] = value;
        renderRubric();
        updateFooter();
      });
    }
  }

  tabShadow.addEventListener('click', () => switchTab('shadow'));
  tabTone.addEventListener('click', () => switchTab('tone'));
  tabList.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next: ActiveTab = activeTab === 'shadow' ? 'tone' : 'shadow';
    switchTab(next);
    (next === 'shadow' ? tabShadow : tabTone).focus();
  });
  mainAction.addEventListener('click', handleMainAction);

  helpButton.addEventListener('click', () => openHelp(helpButton));
  helpClose.addEventListener('click', closeHelp);
  helpPanel.addEventListener('click', (event) => {
    if (event.target === helpPanel) closeHelp();
  });
  helpEs.addEventListener('click', () => {
    helpLang = 'es';
    updateShadowGloss();
    renderHelpPanel();
  });
  helpEn.addEventListener('click', () => {
    helpLang = 'en';
    updateShadowGloss();
    renderHelpPanel();
  });

  sentenceEl.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    clearHelpTimer();
    helpLongTimer = window.setTimeout(() => {
      helpLongTimer = null;
      openHelp(helpButton);
    }, hoverThresholdMs);
  });
  sentenceEl.addEventListener('pointerleave', clearHelpTimer);
  sentenceEl.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    clearHelpTimer();
    helpLongTimer = window.setTimeout(() => {
      helpLongTimer = null;
      openHelp(helpButton);
    }, TOUCH_LONG_PRESS_MS);
  });
  sentenceEl.addEventListener('pointerup', clearHelpTimer);
  sentenceEl.addEventListener('pointercancel', clearHelpTimer);
  sentenceEl.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('pagehide', onPageHide);
  document.addEventListener('keydown', onKeyDown);

  renderShadowItem(true);
  renderToneItem();
  updateFooter();

  return () => {
    flowToken += 1;
    stopAudio();
    clearTimers();
    releaseStream();
    closeAudioGraph();
    if (take) {
      URL.revokeObjectURL(take.url);
      take = null;
    }
    if (recovered) {
      URL.revokeObjectURL(recovered.url);
      recovered = null;
    }
    clearHelpTimer();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('pagehide', onPageHide);
    document.removeEventListener('keydown', onKeyDown);
  };
}

let cleanup: (() => void) | null = null;

function setupVoice(): void {
  const root = document.getElementById('voice-island');
  if (!root) {
    cleanup?.();
    cleanup = null;
    return;
  }
  if (cleanup && root.dataset.voiceReady === 'true') return;
  cleanup?.();
  cleanup = null;
  root.dataset.voiceReady = 'true';
  cleanup = initVoice(root);
}

document.addEventListener('astro:page-load', setupVoice);
document.addEventListener('astro:before-swap', () => {
  cleanup?.();
  cleanup = null;
});
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupVoice, { once: true });
} else {
  setupVoice();
}
