# UI redesign — science-based study, speaking & listening first (fuxi-yuxi)

Branch: `feat/ui-redesign` · Status: active

Design-led redesign of the fuxi-yuxi PWA through gentle-design artboards under `design/<slug>/`; app code changes only after the human picks a direction.

## Specs

S1 — The redesign runs with gentle-design artboards first: "me gustaría que me ayudaras a disegnar iniciemosgentle design" (user, verbatim), so directions are written to `design/<slug>/` and reviewed on the canvas before any `apps/web/` change.

S2 — Scope is all four screen groups the user selected: "Repaso (review), Inicio + navegación, Lecciones y ejercicios, Configuración y progreso".

S3 — The learning criterion is the user's own: "aprender basado en ciencia [con tres frentes de tipos de input o output: habla, escucha, escritura, lectura; habla y escucha es lo mas importante del mundo]" — the design makes the four skill fronts (speaking, listening, reading, writing) explicit and puts speaking and listening first.

S4 — Design system comes from the project's real styles: source `apps/web/src/styles/global.css` (and component styles); `design/system.md` and `design/system.html` are synced first, and every artboard uses only those tokens and component rules.

S5 — Existing product constraints stay: Chinese-first UI with progressive disclosure help (Spanish default, English option), installable offline PWA, 15-minute daily session, Lessons 17–18 content (汉语教程 1下).

## Tasks

T1 · Design system sync: write design/system.md and design/system.html from apps/web/src/styles/global.css · S4 · gentle-ai-worker · commit: yes
T2 · Three direction artboards for the core study loop (review screen), differing in structure/visual strategy, built on the synced system · S1, S2, S3, S5 · gentle-ai-worker · commit: yes
T3 · Expand the chosen direction to all four screen groups · S2, S3, S5 · gentle-ai-worker · commit: yes
T4 · Implement the chosen artboards in apps/web (only after the human picks and approves) · S5 · gentle-ai-worker · commit: yes
T5 · Research digest recorded at docs/design-research.md (evidence→UI mapping, product patterns, PWA feasibility, ergonomics, the three directions) · S1, S3 · gentle-ai-worker · commit: yes
T6 · Visual references digest recorded at docs/design-references.md (13 real screens with URLs, grouped by direction, what to steal / what to avoid) · S1, S3 · gentle-ai-worker · commit: yes
T7 · Scientific verification of the 13 patterns + citation check recorded at docs/design-science-check.md, with corrections applied in docs/design-research.md · S3 · gentle-ai-worker · commit: yes
T8 · Design-system visual references for a non-generic identity recorded at docs/design-system-references.md · S1, S4 · gentle-ai-worker · commit: yes

## Log

L1 · User (verbatim): "ya la vi pero me gustaría que me ayudaras a disegnar iniciemosgentle design lo ahre ahortia porfa"

L2 · User scope + criterion answers (verbatim): "Repaso (review), Inicio + navegación, Lecciones y ejercicios, Configuración y progreso" — criterion: "aprender basado en ciencia [con tres frentes de tipos de input o output: habla, escucha, escritura, lectura; habla y escucha es lo mas importante del mundo]"

L3 · Design gate: gentle_design list reported no designs in design/, no design/system.md, one design source (apps/web/src/styles/global.css), canvas not running — so the design system sync (T1) runs before any artboard.

L4 · Design research digest (explorer, sources kept in docs/design-research.md): retrieval practice g≈0.50 and immediate corrective feedback (answer + diff + one-line rule + recycle later); interleaving g≈0.40 so sessions mix lessons/tones, not blocked by lesson; default Again/Good grade with next-interval labels and undo (4-button optional); input before output in the same session; separate listening/speaking/reading/writing tracking (input practice barely transfers to speaking); listening via dictation with replay, blurred transcript and peek; speaking via native→record→A/B compare→short rubric self-grade (never label ASR as pronunciation mastery); honest progress (retention, due forecast, front balance, tone map) instead of streak as main metric; on mobile replace hover-help with a visible ? + press/long-press, keep hover as desktop shortcut. Three directions the evidence suggests: 1. Cuatro Frentes, una sesión (home = 听/说/读/写 fronts + a mixed 15-min session weighted to listening/speaking); 2. Estudio de voz sin nota (speaking studio: shadow→record→A/B compare→self-grade, tone minimal pairs); 3. Dificultad honesta (reveal-before-grade 2-button loop, immediate diff+rule feedback, honest progress).

L5 · Slice boundaries so far on feat/ui-redesign: c27fa53 = T5 research digest + this feature document (docs/design-research.md 81 lines, odd/tasks/ui-redesign.md); cabcd95 = T1 design system sync (design/system.md 408 lines + design/system.html 1,929 lines, a capture of global.css tokens and components); 0227f1f = T6 visual references digest (docs/design-references.md).

L6 · T2 artboards (2026-12-30): design/study-loop/ holds three alternative 390×844 self-contained direction artboards plus design.json (feature: odd/tasks/ui-redesign.md) — 01-cuatro-frentes.html "Cuatro Frentes, una sesión" (four 听/说/读/写 tiles with due counts, mixed 15-min session 听5′·说4′·读4′·写2′, listening card with replay/blurred transcript/看一眼 peek, due-only escape hatch); 02-estudio-de-voz.html "Estudio de voz sin nota" (shadow studio: native→countdown→record timer/waveform→A/B compare→3-item rubric self-grade, recovered-take notice, tone minimal-pair drill, explicit no pronunciation score); 03-dificultad-honesta.html "Dificultad honesta" (big hanzi prompt, typed attempt or skip, answer with pinyin + ES/EN gloss + diff + rule + recycle, default two-button 重来/良好 with interval labels, optional four-grade mode, undo, honest progress header). All three are alternatives; the human picks one and the chosen artboard gets named here at handoff.

L7 · Scientific verification (2026-12-30, T7): the headline citations were partly misquoted — retrieval practice g≈0.499 is a single overall effect (Yang 2021), NOT "vs restudy 0.33"; the interleaving 0.40 vs spacing 0.20 split is from Ruitenburg et al. 2026, not Firth 2021/Chen 2021; the dictation study (Jia & Hew 2019) compared social vs individual dictation, not feedback; the self-assessment citations are two different designs (Liao 2025 SA-vs-PA no control; Zheng 2021 self-first cut anxiety but peer-first improved performance). Pattern verdicts: counts-as-buttons SUPPORTED mechanism; 0/5 PARTLY; calm chroma SUPPORTED; word colours PARTLY; blur+peek SUPPORTED attempt-before-reveal; delayed captions INDIRECT; per-char ASR PARTLY (suprasegmental small; word-match only); tri-state INDIRECT; pitch overlay PARTLY/mixed; A/B waveform INDIRECT; reveal-before-grade SUPPORTED with overconfidence risk (Koriat & Bjork 2005) and NO peer-reviewed evidence for 2-vs-4 button accuracy or interval labels/undo (Anki community data only); tone-coloured hanzi PARTLY; staged reveal PARTLY (pinyin-off may cost early phonology). Three design changes implied: (1) interleave only confusable/minimal-pair material and use spacing for word-form vocab (Brunmair & Richter 2019: blocking better for words g=-0.39); (2) never sell self-grading as a performance booster — add rubric A/B plus periodic calibration, keep ASR as word-match; (3) label 2-button, interval labels, undo and delayed captions as UX defaults, not proven, and add delayed calibration checks.

L8 · Design-system visual references (2026-12-30, T8): CJK type references (Source Han Serif / Noto Serif SC, LXGW WenKai, W3C clreq ruby; serif hanzi + sans UI/pinyin, ruby 0.4–0.5em); paper+ink editorial references (读库, 新华字典 双色本, 识典古籍, 西窗烛, 朱批奏折, seals 朱文/白文); Mandarin app identities judged (Pleco, Du Chinese, Chairman's Bao website, Migaku case study as references; HelloChinese/Lingopie/Ninchanese as anti-patterns); anti-AI-slop write-ups (Claude Cookbook frontend aesthetics, prg.sh purple gradient, Monet pitfalls, The Age of Average); identity kit recommendation within existing tokens: serif stack only for hanzi display/reading, vermilion only as rubrication (focus/link/primary/correction/active/one urgent count), seal ≤1 per screen with text label, 0 shadows/gradients/glass, 1px hairlines, tabular-nums, asymmetric 8+3 editorial grid on desktop, ledger-style dashboard, no webfont payload. Full digest: docs/design-system-references.md.

L9 · Human direction pick (verbatim): "todas" — the three directions are combined into one design: Cuatro Frentes home + Estudio de voz speaking front + Dificultad honesta card loop, expanded to all four screen groups (review, home+nav, lessons+exercises, settings+progress) under design/fuxi-redesign/ (T3), applying the identity kit (serif hanzi stack, vermilion rubrication, seal, hairlines, tabular-nums, no shadows/gradients) and the T7 science corrections (interleave confusables only, calibration checks, word-match labeling, unproven defaults labeled).
