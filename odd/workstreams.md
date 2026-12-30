# Workstreams board — fuxi-yuxi

State as of 2026-12-30 · Branch: `feat/ui-redesign` · Purpose: `docs/goals.md`
Read this board for cross-front status, then open each front's feature doc for detail.
Board does not repeat feature-doc state; it points to it.

## 1. Core científico

- **Goal:** base every study rule on peer-reviewed evidence, or label it an unproven UX default.
- **Where it lives:** `docs/prd.md` (§4 evidence base), `docs/design-research.md`, `docs/design-science-check.md`, `odd/tasks/ui-redesign.md` (S3, T5, T7), `design/fuxi-redesign/` (T3 applies the corrections).
- **Current state:** research digest T5 done (`c27fa53`); scientific check T7 done — misquoted citations corrected and research digest updated; T7 design changes queued into T3. M1 review engine runs FSRS-7 via `ts-fsrs` (`docs/m1-record.md` D4).
- **Next unit:** carry T7 corrections into the `design/fuxi-redesign/` artboards (interleave confusables only; calibration checks; word-match labeling; mark unproven defaults), then T4.
- **Gate / decision:** human approves the artboards before any `apps/web/` change (T4).
- **How progress is seen:** Task lines in `odd/tasks/ui-redesign.md`; `docs/design-science-check.md`; commits on `feat/ui-redesign`.

## 2. Diseño lindo / no AI slop

- **Goal:** give fuxi-yuxi a coherent Chinese-first identity (serif hanzi, vermilion rubrication, seal, hairlines, no shadows/gradients) with zero AI-slop defaults.
- **Where it lives:** `design/system.md`, `design/system.html`, `design/study-loop/`, `design/fuxi-redesign/`, `docs/design-references.md`, `docs/design-system-references.md`, `odd/tasks/ui-redesign.md` (S1, S2, S4, T1–T4, T6, T8).
- **Current state:** design system synced from real styles (`cabcd95`); 3 direction artboards in `design/study-loop/` (`4604f28`, layout `13850f3`); visual references (`0227f1f`) and identity kit (`9945c9d`) done; human picked "todas" (L9); full synthesis artboards for all four screen groups are being built in `design/fuxi-redesign/` — T3, four files present so far (`01-inicio-cuatro-frentes`, `02-repaso-dificultad-honesta`, `03-voz-estudio`, `04-lecciones`), untracked.
- **Next unit:** finish T3 with the remaining screen group (settings + progress) and commit the `design/fuxi-redesign/` canvas.
- **Gate / decision:** human approves the completed T3 artboards before T4 implementation starts.
- **How progress is seen:** design canvas at `design/fuxi-redesign/` (and direction source in `design/study-loop/`); task checklist in `odd/tasks/ui-redesign.md`; commits on `feat/ui-redesign`.

## 3. Contenido libros + audios

- **Goal:** map the Drive books and audio folders into transcribable texts, audio, and exercises for 汉语教程 lessons 1–20 (book 1 lessons 1–15, book 2 lessons 15–20+).
- **Where it lives:** `content/lessons/` (`17-他在做什么呢.json`/`.md`, `18-我去超市买东西.json`/`.md`), `scripts/` (`validate-lessons.mjs`, `sync-lessons`, Drive manifest/resolve, `fetch-audio`), gitignored `public/audio/`, `docs/prd.md` §2.1 (Drive folder ids), `docs/lesson-content-template.md`, `odd/tasks/m1-pwa.md` (S4, S7, T2, T3). No dedicated feature doc yet for the lessons 1–20 mapping.
- **Current state:** lessons 17 and 18 imported, validated (0 errors), audio mirrored (`docs/m1-record.md` T2/T3); lessons 1–20 mapping from Drive not started.
- **Next unit:** map Drive folders to lesson ids for lessons 1–16 and 19–20; transcribe/extract and validate them with source-page refs.
- **Gate / decision:** human confirms the lesson-to-Drive-file mapping and whether content gets its own feature doc under `odd/tasks/` (proposed) before transcription begins.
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
