# fuxi-yuxi — Purpose and goals

Date: 2026-12-30 · Branch: `feat/ui-redesign` · Board: `odd/workstreams.md`

## Purpose

fuxi-yuxi is a personal, offline-first Chinese study PWA for learning 汉语教程
(Hanyu Jiaocheng, 3rd edition) through science-based review and practice. It
schedules with FSRS-7 (`ts-fsrs`), checks exercises deterministically, trains the
four skill fronts — 听 listening, 说 speaking, 读 reading, 写 writing — with speaking
and listening first, and keeps the interface Chinese-first with progressive
disclosure help (Spanish default, English option), 15 minutes a day, installable
and usable offline. An LLM, when added later, never owns scheduling or
authoritative answers.

Owner's words (verbatim):

> "quiero que trabajemos [sobre core que es cientificamente como aprender chino; otro frente es el diseño asi lindo [no ai slop]; e ir viendo como va fucionando cada cambio o disegno o asi porfa; otro frente es mapear los libros de drive que te pase y de los audios para transcribirlos y poder trabajar con estos audios y textos y ejercicios del libro de las leccioens desde 1 a 20 o del libro primera parte de 1 a 15 y de libro segunda parte de 15 a 20 creo o mas; anotadlas como todo o en design o asi no lo se como me recomiendas? usemos skills de docs y de architectura y proposito o goals para no perdernos ]"

## Non-goals

- Multiple users, accounts, sharing, leaderboards, or any social feature.
- Native mobile apps; the target is an installable PWA.
- Redistributing the textbook: scans, page images and the PDF are never published or committed.
- An LLM owning scheduling, grades, or authoritative answers.
- Handwriting practice and tone scoring until M4; speech synthesis and ASR-as-pronunciation-score.
- HSK 2.0/3.0, YCT, 听力 and other Drive folders beyond the current 汉语教程 scope (lessons 1–20).
- Anki import/export parity (JSON export first) and any commercial or teacher-facing feature.

## The four program fronts

| Front | Goal (1 line) | What "working" means |
| --- | --- | --- |
| Core científico | Learning mechanics grounded in peer-reviewed evidence | Each study rule cites evidence or is labeled an unproven UX default (`docs/design-science-check.md`) |
| Diseño lindo (no AI slop) | Distinctive Chinese-first identity built from the real tokens | Artboards on `design/<slug>/` approved, then implemented with no generic AI-slop patterns |
| Contenido libros + audios | Map Drive books and audio and turn them into usable lessons | Lessons 1–20 carry validated texts, audio, and exercises with source-page refs |
| Producto / Ingeniería | Ship the offline Chinese-first PWA and make every change visible | M1 criteria met, each unit committed and recorded, owner sees progress as it happens |

## Success signals

- A complete session (audio, review, 组句) works offline on an installed PWA.
- Review happens on schedule and retention holds (docs/prd.md §3.1 G2–G4).
- Speaking and listening lead the session mix; the four fronts are tracked separately.
- Every change or design is visible at its boundary: commit, feature doc Log, or artboard.
- New lessons land from Drive without retyping, validated by `scripts/validate-lessons.mjs`.

## Where truth lives

Purpose and goals: this file. Product scope and evidence: `docs/prd.md`. Milestones:
`docs/m1-record.md`. Active design work: `odd/tasks/ui-redesign.md`. Cross-front
status: `odd/workstreams.md`.
