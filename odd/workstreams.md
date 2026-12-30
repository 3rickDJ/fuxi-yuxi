# Workstreams board — fuxi-yuxi

State as of 2026-12-30 · Branch: `feat/ui-redesign` · Purpose: `docs/goals.md`
Read this board for cross-front status, then open each front's feature doc for detail.
Board does not repeat feature-doc state; it points to it.

## 1. Core científico

- **Goal:** base every study rule on peer-reviewed evidence, or label it an unproven UX default.
- **Where it lives:** `docs/prd.md` (§4 evidence base), `docs/design-research.md`, `docs/design-science-check.md`, `odd/tasks/ui-redesign.md` (S3, T5, T7), `design/fuxi-redesign/` (T3 applies the corrections).
- **Current state:** research digest T5 done (`c27fa53`); scientific check T7 done (`b42b9e0`) — misquoted citations corrected, 13 pattern verdicts recorded; learning core `docs/learning-core.md` recorded (`7d1f612`: 13 principles evidence→rule, 9 labeled unproven defaults, measurement plan, 8 experiments); T7 corrections applied in the `design/fuxi-redesign/` artboards (`e997811`). M1 review engine runs FSRS-7 via `ts-fsrs` (`docs/m1-record.md` D4).
- **Next unit:** carry the learning-core rules into T4 implementation (delayed calibration check, word-match labeling, interleave confusables only, measurement from review log).
- **Gate / decision:** human approves the artboards before any `apps/web/` change (T4).
- **How progress is seen:** Task lines in `odd/tasks/ui-redesign.md`; `docs/design-science-check.md`; commits on `feat/ui-redesign`.

## 2. Diseño lindo / no AI slop

- **Goal:** give fuxi-yuxi a coherent Chinese-first identity (serif hanzi, vermilion rubrication, seal, hairlines, no shadows/gradients) with zero AI-slop defaults.
- **Where it lives:** `design/system.md`, `design/system.html`, `design/study-loop/`, `design/fuxi-redesign/`, `docs/design-references.md`, `docs/design-system-references.md`, `odd/tasks/ui-redesign.md` (S1, S2, S4, T1–T4, T6, T8).
- **Current state:** design system synced from real styles (`cabcd95`); 3 direction artboards in `design/study-loop/` (`4604f28`, layout `13850f3`); references (`0227f1f`, `9945c9d`) and science check (`b42b9e0`) done; human picked "todas"; synthesis `design/fuxi-redesign/` committed (`e997811`); T4 IMPLEMENTED after the human's "ok a T4": foundation `ceb2986` + screens `06b24b1` (voice, settings), `a56bf32` (review), `b951f57` (home + progress), `a3b92ae` (lessons + exercises) — tests 105/105, build 9 pages, precache 74 entries, browser-verified routes.
- **Next unit:** human review of the implemented screens on the local preview; apply comments; then deploy.
- **Gate / decision:** human comments on the implemented screens; deploy decision is the owner's.
- **How progress is seen:** design canvas at `design/fuxi-redesign/` (and direction source in `design/study-loop/`); task checklist in `odd/tasks/ui-redesign.md`; commits on `feat/ui-redesign`.

## 3. Contenido libros + audios

- **Goal:** map the Drive books and audio folders into transcribable texts, audio, and exercises for 汉语教程 lessons 1–20 (verified: 第一册 上 = lessons 1–15, 第一册 下 = lessons 16–30; 1–20 = 上 1–15 + 下 16–20).
- **Where it lives:** `content/lessons/` (`17-他在做什么呢.json`/`.md`, `18-我去超市买东西.json`/`.md`), `content/audio/manifest.json`, `scripts/` (`validate-lessons.mjs`, `sync-lessons`, `resolve-audio.mjs`, `fetch-audio.mjs`), gitignored `public/audio/`, `docs/content-map.md`, `docs/lesson-content-template.md`, `odd/tasks/lessons-1-20.md` (S1–S4, T1–T4), `odd/tasks/m1-pwa.md` (S4, S7, T2, T3).
- **Current state:** lessons 16, 17, 18 imported and validated; lesson 16 transcribed via the temp-venv OCR pilot (`891e68b`, PDF 19–31, 100% Hanzi recall on a lesson-17 probe, 36 vocab rows / 70 exercise items, unverified lines flagged); Drive map `docs/content-map.md`, feature `odd/tasks/lessons-1-20.md`; audio manifest 100 entries (1上 60 incl. intro, 1下 40; `0298b40`); 46 script tests pass; audio present for all of 1–20.
- **Next unit:** transcribe lessons 1–15 and 19–20 with the same OCR route (temp venv `/tmp/fuxi-ocr`, rapidocr) + human spot-check; decide build fetch/precache wiring for 20 lessons (`vercel.json` still fetches only 17-/18-).
- **Gate / decision:** human confirms transcription starting order and the 1–20 audio build/precache policy.
- **How progress is seen:** files and validator output in `content/lessons/` and `scripts/`; commits on `feat/ui-redesign`; docs updates in `docs/` and the future feature doc.

## 4. Producto / Ingeniería

- **Goal:** ship the installable offline Chinese-first PWA and make every unit's change visible to the owner.
- **Where it lives:** `apps/web/`, `vercel.json`, `docs/prd.md`, `docs/m1-record.md`, `odd/tasks/m1-pwa.md`, `odd/tasks/ui-redesign.md` (T4).
- **Current state:** M1 closed 8/8 — all `docs/prd.md` §7.3 criteria verified, criterion 6 confirmed on the owner's physical device (PWA installed 2026-12-30); live at `https://fuxi-yuxi-web.vercel.app` (`docs/m1-record.md`). No `apps/web/` change on this branch yet.
- **Next unit:** T4 implementation of the approved `design/fuxi-redesign` artboards in `apps/web`.
- **Gate / decision:** owner comments/approval on the T4 result; design approval already given ("ok a T4").
- **How progress is seen:** commits on `feat/ui-redesign`; checklist and Log in `odd/tasks/m1-pwa.md` and `odd/tasks/ui-redesign.md`; `docs/m1-record.md`; live deploy URL.

## How to keep this board current

- At every unit boundary (each commit), update only the affected front's **Current state** and **Next unit**, citing the short commit hash.
- Never duplicate state that lives in a feature doc: link `odd/tasks/<slug>.md` and `docs/m1-record.md`, and keep purpose in `docs/goals.md` only.
- Refresh the date in the header when any front changes; leave untouched fronts as they are.
