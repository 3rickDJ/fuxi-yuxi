# fuxi-yuxi roadmap

Date: 2026-12-30 · Purpose: `docs/goals.md` · Cross-front state: `odd/workstreams.md`
State lives in the board and feature docs; this file holds what comes next.

## Now

- **T4 — implement the approved design artboards** (`design/fuxi-redesign/`) in
  `apps/web`: foundation first (tokens, layout, typography), then screens.
- **Content T3 — lessons 1–20**: transcribe/extract lessons 1–16 and 19–20
  (scan → md → validated JSON with `sourcePage`), plus the lessons 1–20 audio
  build/precache wiring for Vercel.

## Next

Owner request, verbatim:

> "deja un todo en el roadmap de mejorar el disegno que este decoupled, y luego que sea hex arch"

- **Design improvements stay DECOUPLED from the learning core.** Visual/UI
  iterations never touch scheduler/cards/store/answer-check logic: the core domain
  stays untouched by CSS/markup work, and design tokens live in styles only.
- **Hexagonal architecture migration.** Extract the domain core (`scheduler.ts`,
  `cards.ts`, `store.ts`, `answer-check.ts`, `checklist-progress.ts`,
  `progress-summary.ts`, `disclosure`/`help-settings` as needed) behind explicit
  ports + adapters; Astro islands, DOM, localStorage and the service worker become
  adapters only; tests pin on the domain ports. Do it before further feature growth.

## Later

- Calibration experiments from `docs/learning-core.md`.
- Tone, handwriting and tone-drill depth (PRD M4).
- Two-button vs four-button validation with real data.
- Lessons 26–30 (no audio in Drive yet).

## Rule

Roadmap todos are not promises — each becomes an `odd/tasks/<feature>.md` before
implementation.
