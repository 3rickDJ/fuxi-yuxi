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
- **Current state:** design system synced from real styles (`cabcd95`); 3 direction artboards in `design/study-loop/` (`4604f28`, layout `13850f3`); visual references (`0227f1f`) and identity kit (`9945c9d`) done; human picked "todas" (L9); full synthesis committed — `design/fuxi-redesign/` 6 artboards + manifest (`e997811`), shown on the canvas, 0 external refs, 0 shadows/gradients.
- **Next unit:** collect canvas comments on `design/fuxi-redesign/` and apply them; then T4 implements the approved boards in `apps/web/`.
- **Gate / decision:** human approves the completed T3 artboards (comments or OK) before T4 implementation starts.
- **How progress is seen:** design canvas at `design/fuxi-redesign/` (and direction source in `design/study-loop/`); task checklist in `odd/tasks/ui-redesign.md`; commits on `feat/ui-redesign`.

## 3. Contenido libros + audios

- **Goal:** map the Drive books and audio folders into transcribable texts, audio, and exercises for 汉语教程 lessons 1–20 (verified: 第一册 上 = lessons 1–15, 第一册 下 = lessons 16–30; 1–20 = 上 1–15 + 下 16–20).
- **Where it lives:** `content/lessons/` (`17-他在做什么呢.json`/`.md`, `18-我去超市买东西.json`/`.md`), `content/audio/manifest.json`, `scripts/` (`validate-lessons.mjs`, `sync-lessons`, `resolve-audio.mjs`, `fetch-audio.mjs`), gitignored `public/audio/`, `docs/content-map.md`, `docs/lesson-content-template.md`, `odd/tasks/lessons-1-20.md` (S1–S4, T1–T4), `odd/tasks/m1-pwa.md` (S4, S7, T2, T3).
- **Current state:** lessons 17 and 18 imported, validated (0 errors), audio mirrored (`docs/m1-record.md` T2/T3); Drive map recorded (`8f0fd84`, `docs/content-map.md` + `odd/tasks/lessons-1-20.md`); audio manifest expanded to 100 entries (1上 60 incl. intro, 1下 40; `0298b40`, 46 script tests pass); only 17–18 transcribed; audio present for all of 1–20 (22-4.mp3 missing, outside 1–20; no audio for 26–30).
- **Next unit:** T3 of lessons-1-20 — transcribe/extract lessons 1–16 and 19–20 (scan → md → validated JSON with sourcePage); decide build fetch/precache wiring for 20 lessons (`vercel.json` still fetches only 17-/18-, and precaching 20 lessons of audio needs a size policy).
- **Gate / decision:** human confirms transcription starting order and the 1–20 audio build/precache policy.
- **How progress is seen:** files and validator output in `content/lessons/` and `scripts/`; commits on `feat/ui-redesign`; docs updates in `docs/` and the future feature doc.

## 4. Producto / Ingeniería

- **Goal:** ship the installable offline Chinese-first PWA and make every unit's change visible to the owner.
- **Where it lives:** `apps/web/`, `vercel.json`, `docs/prd.md`, `docs/m1-record.md`, `odd/tasks/m1-pwa.md`, `odd/tasks/ui-redesign.md` (T4).
- **Current state:** M1 closed 7/8 — all `docs/prd.md` §7.3 criteria verified except criterion 6, pending the owner's on-device PWA install; live at `https://fuxi-yuxi-web.vercel.app` (`docs/m1-record.md`). No `apps/web/` change on this branch yet; T4 waits on artboard approval.
- **Next unit:** owner one-tap install check closes M1 criterion 6; then T4 implements the approved artboards in `apps/web/`.
- **Gate / decision:** owner confirms physical PWA install; owner approves T3 artboards before T4.
- **How progress is seen:** commits on `feat/ui-redesign`; checklist and Log in `odd/tasks/m1-pwa.md` and `odd/tasks/ui-redesign.md`; `docs/m1-record.md`; live deploy URL.

## How to keep this board current

- At every unit boundary (each commit), update only the affected front's **Current state** and **Next unit**, citing the short commit hash.
- Never duplicate state that lives in a feature doc: link `odd/tasks/<slug>.md` and `docs/m1-record.md`, and keep purpose in `docs/goals.md` only.
- Refresh the date in the header when any front changes; leave untouched fronts as they are.
