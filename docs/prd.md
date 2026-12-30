# fuxi-yuxi — Product Requirements Document (PRD)

## 1. Document header

| Field | Value |
| --- | --- |
| Project | fuxi-yuxi (复习 fùxí "review" + 预习 yùxí "preview") |
| Status | Draft v0 |
| Date | 2026-12-22 |
| Owner | Repository owner (sole learner and maintainer) |
| Companion document | `docs/state-of-the-art.md` (survey, adopt/build verdicts, sources) |

Summary: fuxi-yuxi is a personal, offline-first study application for a single
learner working through a Chinese textbook (汉语教程 Hanyu Jiaocheng, 3rd edition).
It turns scanned textbook lessons into structured content, schedules review with the
FSRS algorithm, checks exercises and sentence-building deterministically, and later
adds hints and correction from an LLM that never owns scheduling or authoritative
answers. This document fixes the problem, the evidence-based mechanisms, the MVP
boundary, the milestones, the architecture, the data model, and the recorded owner
decisions.

How to read it: sections 2–4 state the problem and the evidence, sections 5–8 turn
them into goals, stories, the MVP boundary and milestones, sections 9–11 fix the
technical shape and quality constraints, section 12 lists the questions that only
the owner can answer, and sections 13–16 cover risk, metrics, non-goals and sources.

## 2. Problem and context

### 2.1 Current situation

- The learner is stuck at Lesson 17 (第十七课 他在做什么呢) of 汉语教程 Hanyu Jiaocheng,
  3rd edition, 第一册 下 (book 1, volume 2, lessons 16–30).
- Agreed initial scope: Lesson 17 complete (vocabulary, text, grammar, and all five
  exercise sections solved) and Lesson 18 up to its halfway point.
- The source book is a 180-page scanned PDF with no text layer. Lesson 17 starts at
  PDF page ≈31; book page 21 corresponds to PDF page 39; the 组句 exercise is book
  page 23, PDF page 41. Pages can only be read visually or through OCR. At the time
  of writing, no OCR tool (tesseract) is installed; PyMuPDF is available and renders
  pages to images.
- The material is spread across a public Google Drive folder, "Materiales
  Educativos", with this structure:
  - root folder id `1nPsSr1Ihhyn6AaYZ-_v4oap3ysGD-UNi`
  - 汉语教程 Hanyu Jiaocheng (`1NUBRyGx05QxNCp0NKfiGtXsyLFiTU2AA`)
    - 汉语教程 1下 (`1Y7D3-dfXtWmDc8yOnu2FVyD70mpd0jVa`): "Hanhu Jiaocheng 1 下.pdf"
      (`1TXjrbfwKdrxR9epB1VHTRK_NmznEHglC`) and mp3 audio folders, e.g. files
      `17-1.mp3` … `17-4.mp3` for lesson 17
    - 汉语教程 1上, with "Hanyu Jiaocheng 1-1 (Edición Nueva).pdf"
    - 听力 Hanyu Tingli Jiaocheng 1 with per-lesson audio folders (第17课)
    - Presentaciones (only lessons 1–2)
    - 学生材料 (Libros Adicionales, Recursos, Videos)
  - also at root: HSK (2.0), HSK (Versión 3.0), YCT
- Public Drive access without credentials was verified: listing via
  `https://drive.google.com/embeddedfolderview?id=<FOLDER_ID>#list` and download via
  `https://drive.google.com/uc?export=download&id=<FILE_ID>` (tested, HTTP 200).

### 2.2 Consequences

1. Study sessions depend on manual navigation across a PDF, a folder of mp3s and
   unrelated resources, so nothing records what was studied or when it should be
   reviewed.
2. The textbook is a scan, so content extraction is a required, error-prone step and
   must be reviewable and reproducible, not one-off manual typing.
3. Existing exercise sections are on paper: nothing checks the learner's 组句
   (sentence-building) answers or typed answers today.
4. Review is unmanaged: there is no spaced schedule, no audio-linked card, and no
   record of retention.

## 3. Goals and non-goals

### 3.1 Goals

| Id | Goal | Measurement |
| --- | --- | --- |
| G1 | Get the learner past the current block | By the M1 exit, Lesson 17 is fully structured (vocabulary, text, grammar, all five exercise sections solvable in-app) and Lesson 18 is structured through its halfway point; ≥95% of Lesson 17 vocabulary items have hanzi, pinyin, English gloss and an audio reference |
| G2 | Make review happen on schedule | Over any 30-day window after M1, ≥80% of days have at least one completed review session, and ≥80% of due reviews are completed within 24 hours of becoming due |
| G3 | Sustain retention, not cramming | First-attempt correct rate ≥90% on cards at a 7-day interval and ≥85% at a 30-day interval, computed from the review log |
| G4 | Remove dependency on the Drive folder | The app installs as a PWA and a complete review session (audio, review, 组句 exercise) runs with the network disabled; verified against an offline checklist at each release |

### 3.2 Non-goals (explicitly out of scope now)

- Multiple users, public accounts, sharing, leaderboards, any social feature.
- Native mobile apps; the target is an installable PWA.
- Content beyond Lesson 17 and the first half of Lesson 18.
- Redistributing the textbook: scans, page images and the original PDF are never
  published or committed.
- Handwriting practice and tone-drill scoring in the MVP; they are scheduled for M4.
- Full HSK deck coverage, HSK 2.0 and 3.0 sets, YCT, 听力 or the other Drive folders.
- Anki import/export parity (export is JSON first).
- Speech synthesis or automatic pronunciation scoring.
- Any commercial, subscription or teacher-facing feature.

## 4. Evidence base

Each learning principle we rely on is mapped to the product mechanism that
implements it and to its source. URLs are in section 16.

| Principle | Product mechanism | Source |
| --- | --- | --- |
| Spacing | Every review state feeds an FSRS schedule (`ts-fsrs` in the browser); items are never reviewed on demand-only, and long-lived items get longer gaps | Kim & Webb (2022); Latimier, Peyre & Ramus (2021) |
| Retrieval practice | A review card always requires an answer from memory (reveal is not the default path); no re-reading cards exist | Latimier, Peyre & Ramus (2021) |
| Activity-type interaction | Two card families exist and are scheduled separately: flashcard cards (recognition/recall) and cloze fill-in-the-blank cards. They are generated from the same vocabulary item but are not interchangeable | Kim & Webb (2023) |
| Tone training with feedback | Tone-discrimination drills with immediate per-trial right/wrong feedback and a target of a few minutes of play per session (M4) | Edge et al. (2012), Tip Tap Tones; "Optimizing L2 phonetic learning" |
| Output / typed feedback | Typed-answer exercises (including 组句 sentence building) are checked deterministically and return immediate feedback, rather than being self-graded | "Optimizing L2 phonetic learning" |
| Distributed practice background | Explanatory framing for interval growth; no additional mechanism | Edmonds, Gerbier et al. (2021); ERIC EJ1365275 |

### 4.1 What the evidence does not say

- It does not say that FSRS on its own improves learning outcomes. FSRS benchmark
  numbers (log loss, RMSE(bins), AUC — see `docs/state-of-the-art.md` §2.1) measure
  recall *prediction* quality, not learning gains. We adopt FSRS for a defensible,
  maintained schedule, and we do not optimise the product for those metrics.
- It does not say that an LLM assistant improves retention. Hints, corrections and
  generated items are a product hypothesis, measured through the metrics in section
  14.
- It does not say a web PWA outperforms paper plus audio. That comparison is out of
  scope.

## 5. Decisions taken

### 5.1 Decided

| Id | Decision | Basis |
| --- | --- | --- |
| A1 | Project name is fuxi-yuxi | Session context |
| A2 | Initial learning scope is Lesson 17 complete plus Lesson 18 to halfway | Session context |
| A3 | Scheduling uses `ts-fsrs` (Official TypeScript port of FSRS, MIT, v6.0.1) in the browser | `docs/state-of-the-art.md` §2; D4 |
| A4 | The front end is an Astro 5 static-first PWA with islands, built with `@vite-pwa/astro` | §5, and the NFRs in section 11 |
| A5 | Architecture is TypeScript-first: a shared TypeScript core for the `ts-fsrs` wrapper, card generation rules and deterministic answer checking, and a TypeScript content pipeline under `scripts/` | Section 9; D4 |
| A6 | The LLM never owns scheduling or authoritative answers. It proposes; the learner and deterministic tests accept | Section 9.4 |
| A7 | Textbook scans and page images are never committed or redistributed; only derived study data is stored | Section 13 |
| A8 | Dictionary meanings come from CC-CEDICT with its attribution and share-alike obligations | `docs/state-of-the-art.md` §4 |
| A9 | Repository documentation is written in English | This deliverable; learner-facing language is fixed by D6 (Chinese-first UI with progressive disclosure of help) |
| D1 | Deployment target is Vercel | Owner decision, 2026-12-22 (section 12) |
| D3 | Progress storage is local-only with JSON export for M1–M2; server sync is deferred to M3 at the earliest | Owner decision, 2026-12-22 (section 12) |
| D4 | TypeScript-first for M1–M2; no Rust toolchain in the MVP. Rust stays a deferred option and, when it arrives, arrives as a dependency (`@open-spaced-repetition/binding` for personal parameter optimization), not code we write | Owner decision (REVISED), 2026-12-22 (section 12) |
| D5 | Audio mp3s stay sourced from the public Google Drive as origin of truth but are not streamed at runtime; lesson JSON references Drive file id plus relative local path, and a content-pipeline step downloads them into `public/audio/` (gitignored) before dev/build, served by Vercel | Owner decision, 2026-12-22 (section 12) |
| D2 | No LLM in M1. At M3 the assistant uses a bring-your-own-key call made from the browser (key stored locally in the browser, no server). A server proxy is only reconsidered if D3 later adds sync | Owner decision, 2026-12-22 (section 12) |
| D6 | Chinese-first UI with progressive disclosure of help: default interface language is Chinese; gloss/translation/pinyin help is hidden until requested; help language is Spanish or English (default Spanish); help is revealed by hovering longer than a configurable threshold (default 1.5 s) or holding a key; answers stay hidden until a recall attempt is made. Spaced repetition stays; repository documentation stays English | Owner decision, 2026-12-22 (section 12 and 11.1) |
| D7 | Daily review target is 15 minutes per day | Owner decision, 2026-12-22 (section 12) |
| D8 | Transcription combines both automatic methods: a vision-capable model reads PyMuPDF-rendered page PNGs, and local OCR (tesseract with `chi_sim`, to be installed as part of content-pipeline work) produces a second automatic pass. The passes are reconciled, and a human spot check remains mandatory before a lesson is verified. The pipeline is automatic-first | Owner decision, 2026-12-22 (section 12) |

### 5.2 Open decisions

None. All eight decisions (D1–D8) are answered and recorded in section 5.1 and
section 12.

## 6. Users and user stories

### 6.1 User

One user: the learner, studying Chinese at the Lesson 17 level, with a phone and a
computer, intermittent connectivity, and a daily routine measured in minutes. There
are no administrators, teachers or other learners in this version.

### 6.2 User stories

| Id | Story | Acceptance criteria |
| --- | --- | --- |
| US-1 | As the learner, I want the day's due reviews in one queue, so I do not decide what to study | The home screen shows a due count per card type and a single "start review" action; a session contains only cards whose due date has passed |
| US-2 | As the learner, I want to answer a card, rate my recall, and have the next due date computed for me | Submitting a response shows the expected answer; the four FSRS rating options update the card state; the resulting due date is persisted and recomputed identically after a page reload |
| US-3 | As the learner, I want to hear the lesson audio for a word or sentence while reviewing | Each vocab item and sentence with an audio reference plays its mp3 with one action; missing audio shows a visible marker rather than failing silently |
| US-4 | As the learner, I want to solve the 组句 sentence-building exercise in the app and know whether my answer is right | Drag-or-tap tokens form a sentence; submission is checked against expected answers and accepted alternatives; a wrong answer reports which tokens are misplaced when that is determinable, and never marks a listed alternative wrong |
| US-5 | As the learner, I want the app to keep working without network | After first load and install, review, audio and 组句 exercise work with the network disabled; progress made offline is not lost when connectivity returns |
| US-6 | As the learner, I want my progress in a file I control | An export action downloads a single JSON file containing review logs, card states and settings, and importing it restores the same states |
| US-7 | As the learner, I want a hint or a correction when I am stuck, without the assistant changing my schedule | Requesting a hint returns assistant text labelled as a suggestion; it does not alter card state, due dates or the stored accepted answers |
| US-8 | As the learner, I want to see whether I am actually keeping up | A metrics view reports review adherence, 7-day and 30-day retention, lessons completed and time per session, computed from the review log |

## 7. MVP (Milestone M1)

### 7.1 In scope

1. Structured content for Lesson 17 (vocabulary, text, grammar, all five exercise
   sections) and Lesson 18 through its halfway point, stored as validated lesson JSON
   with source PDF page references.
2. An installable Astro 5 PWA with `@vite-pwa/astro`: home screen with due counts,
   review session, audio playback, and the 组句 sentence-building exercise with
   deterministic answer checking.
3. FSRS scheduling in the browser through `ts-fsrs`, persisting card state locally
   (`localStorage`/IndexedDB with JSON export, D3).
4. Offline support for a complete session after first load.
5. Deployment to Vercel (D1).

### 7.2 Out of scope for M1

- Cloze cards and typed-recall cards (M2), the reproducible page→JSON pipeline (M2),
  LLM assistance and sync (M3), handwriting, tone drills, HSK mapping, dashboards
  (M4).
- Accounts, multi-device conflict resolution, and Anki-compatible export.

### 7.3 Exit criteria checklist

- [x] `content/lessons/lesson-17.json` and `lesson-18.json` validate against the
      schema in section 10, and every item carries a source PDF page reference.
- [x] Lesson 17 has all five exercise sections present, and at least the 组句
      exercise is solvable in-app with answer checking.
- [x] Every Lesson 17 vocabulary item has hanzi, pinyin, English gloss and either an
      audio reference or a visible missing-audio marker (G1).
- [x] A review session of at least 20 cards completes in the browser, and the card
      states produce identical due dates after a reload and after an export/import
      round trip (US-2, US-6).
- [x] With the network disabled, a full session (review, audio, 组句) completes with
      no lost progress (G4, US-5).
- [ ] The app is reachable at the D1 deployment target and installs as a PWA on
      mobile. — Verified live at https://fuxi-yuxi-web.vercel.app over HTTPS with
      manifest, 192/512/maskable icons, active service worker and offline precache,
      and start_url in scope; actual install on a physical mobile device is pending
      the owner's one-tap step.
- [x] The JS bundle for the review screen is within the section 11 budget or the
      overage is recorded with its cause.
- [x] M1 record in the repository names the decisions D1–D8 that affected it and
      their answers.

## 8. Milestones

| Milestone | Scope | Objective exit criteria |
| --- | --- | --- |
| M0 — Foundations | This PRD, `docs/state-of-the-art.md`, and answers to the open decisions | Both documents exist and are self-consistent; D1–D8 each have a recorded answer or an explicit deferral with a date; repository layout from section 9.4 is agreed |
| M1 — MVP | Lesson 17 and Lesson 18 first half as structured content; installable Astro PWA with FSRS-scheduled review, audio playback, 组句 exercise with answer checking, offline support, deployed | The section 7.3 checklist is fully checked |
| M2 — Content pipeline and card breadth | Reproducible pipeline from scanned page image to lesson JSON; cloze and typed-recall cards; deterministic answer-checking tests | Re-running the pipeline on the source pages reproduces the committed lesson JSON byte-for-byte (or the diff is limited to recorded corrections); the pipeline is idempotent; cloze and typed-recall cards are generated by documented rules and appear in review; answer checking has a test suite that covers every exercise in Lessons 17–18 including accepted alternatives and rejects |
| M3 — Assistant and sync | LLM assistant for hint generation, free-sentence correction and extra item generation with human approval; progress sync | Hints and corrections never modify schedule state or accepted answers (test-enforced); generated items stay pending until approved by the learner; sync converges across two devices without losing a review, and a conflict is resolved by a documented, tested rule |
| M4 — Depth and measurement | Handwriting with `hanzi-writer`, tone-discrimination drills, HSK vocabulary mapping, metrics dashboard | Handwriting data licence is verified before bundling; tone drill returns per-trial feedback and logs results (US-7 evidence path, section 4); each vocab item maps to an HSK level or is marked unmapped; the dashboard reports every metric in section 14 from real review-log data |

## 9. Architecture

### 9.1 Shape

- **Front end**: Astro 5, static-first, with islands for interactive parts (review
  session, audio player, 组句 builder). PWA generated by `@vite-pwa/astro` on top of
  `vite-plugin-pwa` / Workbox `generateSW`.
- **Scheduler**: `ts-fsrs` (Official TypeScript port of FSRS by
  open-spaced-repetition, npm v6.0.1, MIT, ≈484k weekly downloads) runs in the
  browser. It exposes the FSRS-7 model through `FSRS7Model`, with FSRS-3…FSRS-6
  still available. A shared TypeScript core module wraps the scheduler and owns
  card generation rules and deterministic answer-checking logic, so the browser and
  the tests run the same code.
- **Content pipeline** (`scripts/`): TypeScript scripts that turn a page image plus
  manual or assisted transcription into lesson JSON: segmentation, CC-CEDICT lookup
  for pinyin and glosses, audio manifest assembly, validation against a schema (zod
  or equivalent), and mirroring the referenced audio files. Runs on Node; no Rust
  toolchain is required.
- **Progress storage**: local-only (`localStorage`/IndexedDB) with single-file JSON
  export and lossless import (D3). Server sync is deferred to M3 at the earliest.
- **Audio**: lesson JSON carries audio references by Drive file id plus a relative
  local path. A content-pipeline step downloads the referenced mp3s into
  `public/audio/` (gitignored, not committed) before dev/build; Vercel serves them
  from the deployment (D5). Drive remains the origin of truth and is never accessed
  at runtime.
- **Deferred Rust** (D4): the earlier "Rust WASM core" recommendation is superseded
  for M1–M2. There is no Rust toolchain in the MVP. Rust stays a deferred option
  and, when it arrives, arrives as a dependency rather than as code we write:
  personal parameter optimization runs on `@open-spaced-repetition/binding`
  (napi-rs binding over `fsrs-rs`, public beta), which the `ts-fsrs` optimizer guide
  documents. A Rust HTTP service (Axum) is only reconsidered if D2 or D3 later
  choose a server.
- **Optional HTTP service** (later, M3, only if D2 or D3 choose a server): sync and
  LLM proxying; a Rust/Axum service is reconsidered only then (D4). It is
  deliberately optional in the architecture so M1 has no server to run.

### 9.2 Flow

```
  scanned PDF page
        |  (visual reading or OCR, human-verified)
        v
  transcription (text per section)
        |
        v
  scripts/ content pipeline (TypeScript)  ---->  segmentation
        |                                       CC-CEDICT lookup (pinyin, gloss, id)
        |                                       audio manifest
        |                                       downloads referenced mp3s --> public/audio/
        v
  content/lessons/lesson-XX.json   (validated against schema)
        |
        +--------------------+-------------------------+
        |                                              |
        v                                              v
  Astro 5 PWA (static)                         pipeline / unit tests (TypeScript)
    islands: review, 组句, audio                  (answer checking, validation)
        |
        v  (in-browser, ts-fsrs)
  shared TypeScript core  -->  ts-fsrs (FSRS7Model)
        |
        v
  card states + review log  (localStorage/IndexedDB + JSON export; optional sync in M3)

  M3 only:  PWA  -->  optional API service (sync + LLM proxy)  -->  LLM provider
                          |  sync                                  |  hints,
                          |  progress                              |  corrections,
                          v                                        v  candidate items
                     progress store                        proposals only, learner approves
```

### 9.3 The authority boundary (prominent constraint)

The LLM must never own scheduling or authoritative answers. Concretely:

- Card states, due dates and retention statistics are computed only by the browser
  scheduler module wrapping `ts-fsrs`. No LLM output is ever written into a
  schedule.
- Expected answers and accepted alternatives for exercises live in versioned lesson
  JSON and are covered by tests. An LLM suggestion is stored, if at all, in a
  separate `proposals` field with pending status.
- A suggestion becomes part of content only through human approval, recorded in the
  diff of the lesson JSON. Nothing else promotes a proposal.
- A prompt or model change can therefore never silently change what counts as a
  correct answer or when a card is due.

### 9.4 Proposed repository layout

```
apps/
  web/                 Astro 5 PWA (pages, islands, styles, PWA config)
src/
  lib/                 shared TypeScript core: ts-fsrs wrapper, card generation,
                       answer checking
scripts/
  content/             TypeScript pipeline: page → lesson JSON, schema validation,
                       content checks, audio mirroring
content/
  lessons/             lesson-17.json, lesson-18.json, ...
  audio/               audio manifest (Drive file ids + relative local paths)
public/
  audio/               mirrored mp3s downloaded by the pipeline (gitignored, not committed)
docs/
  prd.md               this document
  state-of-the-art.md  survey and adopt/build verdicts
```

## 10. Data model

### 10.1 Lesson JSON sketch

One file per lesson under `content/lessons/`. Field names below are normative for
the MVP; the sketch is illustrative JSON, not a final schema.

```json
{
  "id": "lesson-17",
  "title": { "hanzi": "第十七课", "pinyin": "Dì shíqī kè", "english": "Lesson 17" },
  "source": {
    "book": "汉语教程 1下 (3rd ed.)",
    "pdfPageRange": [31, 45],
    "bookPageRange": [21, 26]
  },
  "sections": [
    { "kind": "vocabulary", "items": ["vocab-17-01"] },
    { "kind": "text", "itemIds": ["text-17-a"] },
    { "kind": "grammar", "itemIds": ["gram-17-01"] },
    { "kind": "exercises", "itemIds": ["ex-17-1", "ex-17-2", "ex-17-3", "ex-17-4", "ex-17-5"] }
  ],
  "vocab": [
    {
      "id": "vocab-17-01",
      "hanzi": "正在",
      "pinyin": "zhèngzài",
      "english": "in the middle of (doing)",
      "gloss": "adv. in the process of",
      "partOfSpeech": "adverb",
      "audioRef": "17-1.mp3#t=12.4",
      "cedictId": "正在 正在 [zheng4 zai4] /in the process of/",
      "sourcePage": 39,
      "hskLevel": null
    }
  ],
  "sentences": [
    {
      "id": "sent-17-01",
      "sourcePage": 39,
      "text": "他在做什么呢？",
      "audioRef": "17-1.mp3#t=31.0",
      "tokens": [
        { "surface": "他", "pinyin": "tā", "gloss": "he", "vocabId": null, "cedictId": "他 他 [ta1] /he/him/his/" },
        { "surface": "在", "pinyin": "zài", "gloss": "in the middle of", "vocabId": "vocab-17-01", "cedictId": "在 在 [zai4] /at/in/exist/" },
        { "surface": "做", "pinyin": "zuò", "gloss": "to do", "vocabId": null, "cedictId": "做 做 [zuo4] /to do/to make/" },
        { "surface": "什么", "pinyin": "shénme", "gloss": "what", "vocabId": "vocab-17-02", "cedictId": "什么 什么 [shen2 me5] /what?/who?/something/anything/" },
        { "surface": "呢", "pinyin": "ne", "gloss": "(question particle)", "vocabId": null, "cedictId": "呢 呢 [ne5] /(question particle)/" }
      ]
    }
  ],
  "exercises": [
    {
      "id": "ex-17-5",
      "kind": "sentence-build",
      "sourcePage": 41,
      "prompt": "组句: arrange the words into a sentence",
      "tokens": ["他", "正在", "看", "电视"],
      "expected": ["他正在看电视。"],
      "acceptedAlternatives": [],
      "vocabIds": ["vocab-17-01"]
    },
    {
      "id": "ex-17-3",
      "kind": "typed-fill",
      "sourcePage": 40,
      "prompt": "Fill in the blank: 他 ____ 做作业。",
      "expected": ["正在"],
      "acceptedAlternatives": []
    },
    {
      "id": "ex-17-2",
      "kind": "checklist",
      "sourcePage": 40,
      "prompt": "Read the text aloud",
      "selfChecked": true
    }
  ],
  "cardRules": { "version": 1 }
}
```

### 10.2 Rules on content

- Every vocab item, sentence token, sentence and exercise carries `sourcePage`
  (book page) and, where relevant, the PDF page range in `source`. A human spot
  check per lesson compares these references against the scan.
- `expected` is the authoritative answer list; `acceptedAlternatives` lists other
  strings that must also be accepted. Both are test-covered. Anything not listed is
  rejected.
- `audioRef` is either a resolvable reference under D5 (Drive file id plus relative
  local path) or `null`; `null` renders a visible missing marker and is counted by
  the content validator.
- Content validation is a content-pipeline script; the build fails if a lesson does
  not validate.

### 10.3 Vocab item to card types

Every vocab item is a source record. Card instances are generated from it by
`cardRules.version`; each generated card stores its own FSRS state, because the
schedule per card type differs.

| Card type | Prompt | Answer | Generated for | Milestone |
| --- | --- | --- | --- | --- |
| Recognition (hanzi→meaning) | hanzi (and pinyin hidden) | English meaning or gloss | Every vocab item | M1 |
| Recall (meaning→hanzi) | English meaning | typed hanzi (accepted with variants) | Every vocab item marked productive | M2 |
| Audio→meaning | audio clip only | meaning | Every vocab item with `audioRef` | M1 |
| Cloze | sentence with the target word blanked | typed hanzi for the blank | Sentences that reference the item via `vocabId`, one card per occurrence capped by rule | M2 |
| Sentence build | shuffled tokens from the 组句 exercise | token order compared to `expected`/`acceptedAlternatives` | Every 组句 exercise | M1 |

Card generation must be deterministic: the same lesson JSON and rule version produce
the same card ids, so review state never orphans on rebuild. The cloze and flashcard
families are recorded with distinct `cardType` values because spacing effects differ
by activity type (section 4).

## 11. Non-functional requirements

| Id | Requirement |
| --- | --- |
| N1 | Offline-first: after first load and install, a complete session works with no network. Review data is written locally before any sync attempt |
| N2 | Installable PWA: valid manifest, icons, standalone display; installable on Android and desktop browsers |
| N3 | Works on mobile: every study screen is usable at 360px width, with touch targets sized for thumbs |
| N4 | Performance budget: target under 100KB of JavaScript for the review screen. Exceeding it requires a recorded reason in the milestone record |
| N5 | Deterministic scheduler: identical card state and identical ratings must yield identical due dates across reloads, export/import round trips and devices — covered by a test |
| N6 | Accessibility basics: semantic controls, keyboard-operable review and 组句 builder, visible focus, contrast sufficient for body text, audio has a visible text equivalent |
| N7 | Data ownership: progress exports as a single JSON file and imports back losslessly. An Anki-compatible export may be considered later (section 15) |
| N8 | Content integrity: lesson JSON validated in CI; every item traceable to a source page |
| N9 | No secrets in the repository; D2's browser-held key is stored locally in the browser only and stays out of the repo and built artifacts |
| N10 | Reproducible content pipeline: pipeline output for the same input pages is byte-stable, and corrections are recorded as diffs with justification |

### 11.1 Immersion and progressive disclosure (from D6)

- (a) The default UI language is Chinese.
- (b) Pinyin and glosses are hidden by default on every review card.
- (c) Hovering for longer than the configured threshold (default 1.5 s) reveals
  help; releasing the pointer hides it again.
- (d) An equivalent keyboard/touch gesture reveals help (press-and-hold a key;
  long-press on touch), because hover does not exist on touch devices.
- (e) Help language is a setting with Spanish and English options, default
  Spanish.
- (f) Card grading (Again/Hard/Good/Easy) is offered only after the learner has
  either revealed help or explicitly skipped, so recall is attempted first.
- (g) All of the above are covered by deterministic tests in M2.

## 12. Questions for the human (all eight answered)

All eight questions (D1–D8) are answered by the owner. Each answer records the
decision first and keeps the original options and recommendation underneath as
history. Implementation follows the recorded answers.

### D1. Deployment target

**Answered**: **Vercel** — zero-configuration Astro static deploy and an official
Astro adapter cover M1 immediately, and Vercel serves the mirrored lesson audio from
`public/audio/` (D5) (owner decision, 2026-12-22).

Original options and recommendation (kept as history):

- Options: (a) Vercel, (b) DigitalOcean App Platform, (c) AWS Amplify.
- Recommended default: **(a) Vercel** — zero-configuration Astro static deploy and
  an official Astro adapter cover M1 immediately. Choose (b) if you want a later
  Rust API service on the same platform (M3); the cost is running a service for an
  app that needs none at M1. (c) was named by the requester, but no specifics were
  verified in this pass.

### D2. LLM integration mode

**Answered**: **no LLM in M1**. At M3 the assistant uses a bring-your-own-key call
made from the browser (the key is stored locally in the browser, with no server).
A server proxy is only reconsidered if D3 later adds sync (owner decision,
2026-12-22).

Original options and recommendation (kept as history):

- Options: (a) browser-side, bring-your-own-key; (b) server proxy holding the key;
  (c) both; (d) none in the MVP.
- Recommended default: **(d) none in the MVP**, then **(a)** at the start of M3 —
  M1 has no assistant need, and a browser-held key needs no server. A server proxy
  is only justified once D3 adds sync.

### D3. Progress storage and sync

**Answered**: **local-only with JSON export for M1–M2; server sync deferred to M3 at
the earliest** — local storage is one writer, needs no authentication, and user
story US-6 already gives the learner a portable backup (owner decision, 2026-12-22).

Original options and recommendation (kept as history):

- Options: (a) local-only with JSON export; (b) server sync with an account.
- Recommended default: **(a) local-only with JSON export** for M1–M2, revisiting
  (b) in M3. Local storage is one writer, needs no authentication, and user story
  US-6 already gives the learner a portable backup.

### D4. Rust depth

**Answered (REVISED)**: **TypeScript-first for M1–M2; no Rust toolchain in the
MVP** — the owner asked whether Rust is really needed now and said they want it fast
and easy. Scheduling runs in the browser with `ts-fsrs` (Official TypeScript port of
FSRS by open-spaced-repetition, npm v6.0.1, MIT, ≈484k weekly downloads; exposes the
FSRS-7 model through `FSRS7Model`, with FSRS-3…FSRS-6 still available). Rust stays a
**deferred** option and, when it does arrive, arrives as a dependency rather than as
code we write: personal parameter optimization runs on
`@open-spaced-repetition/binding` (napi-rs binding over `fsrs-rs`, public beta),
which the `ts-fsrs` optimizer guide documents; a Rust HTTP service (Axum) is only
reconsidered if D2 or D3 later choose a server. This revises the earlier Rust-core
recommendation; section 9 is updated to match (owner decision, 2026-12-22).

Original options and recommendation (kept as history):

- Options: (a) WASM core only; (b) WASM core plus a Rust API service.
- Recommended default: **(a) WASM core only** through M2. Add the Axum service in M3
  only if D3 selects (b) or D2 selects (b).

### D5. Audio hosting

**Answered**: **mp3s stay sourced from the public Google Drive as the origin of
truth, but are not streamed from Drive at runtime** — lesson JSON carries audio
references by Drive file id plus a relative local path; a small content-pipeline
step downloads the referenced files into `public/audio/` (gitignored, not committed)
before dev/build, and Vercel serves them from the deployment. Rationale: offline
support requires local files, and Drive links are unauthenticated and can rot.
Caveat: the deployment URL is public, so if the repository or deployment is ever
made public the mirrored textbook audio must not be redistributed — drop it or move
to private object storage (owner decision, 2026-12-22).

Original options and recommendation (kept as history):

- Options: (a) mirror the public Drive mp3s into the repository and deploy target;
  (b) stream from Google Drive at runtime; (c) mirror to private object storage.
- Recommended default: **(a)** for the Lesson 17–18 audio files only — offline
  support (section 11, N1) is impossible if audio streams from Drive, and the Drive
  URLs are public but unauthenticated and can rot. Before mirroring, confirm the
  files may be redistributed (section 13, R3); if not, fall back to (c).

### D6. Learner-facing language

**Answered**: **Chinese-first UI with progressive disclosure of help**. The owner
explicitly asked for "aggressive immersion with help":

- The default interface language is Chinese.
- Help (gloss/translation/pinyin) is hidden until the learner asks for it.
- Help language is configurable between Spanish and English (default Spanish).
- Help is revealed by hovering for longer than a configurable number of seconds
  (default 1.5 s) or by holding a key.
- Answers stay hidden until a recall attempt is made, to force active recall.
- Spaced repetition stays.
- Repository documentation remains English (A9).

This is a requirement, recorded as testable requirements in section 11.1 (owner
decision, 2026-12-22).

Original options and recommendation (kept as history):

- Options: (a) Spanish UI and notes, English vocab glosses (dictionary source),
  Chinese lesson text; (b) English UI and notes; (c) Chinese UI. Repository
  documentation stays English in all cases (A9).
- Recommended default: **(a)** — the learner's working language is Spanish while
  CC-CEDICT supplies English glosses.

### D7. Daily review target minutes

**Answered**: **15 minutes per day** (owner decision, 2026-12-22).

Original options and recommendation (kept as history):

- Options: (a) 10 minutes, (b) 15 minutes, (c) 20 minutes, (d) 30 minutes.
- Recommended default: **(b) 15 minutes** — long enough for audio-linked cards and a
  组句 block, short enough to hold a daily habit; the number becomes the G2 adherence
  denominator for "a completed session".

### D8. Transcription method for the scanned pages

**Answered**: **both automatic methods combined**. A vision-capable model reads
PyMuPDF-rendered page PNGs, and a local OCR engine (tesseract with `chi_sim`, not
installed yet) produces a second automatic pass. The two passes are reconciled,
and a human spot check remains mandatory before a lesson is treated as verified.
The pipeline is automatic-first, and the tesseract dependency is to be installed as
part of the content-pipeline work (owner decision, 2026-12-22).

Original options and recommendation (kept as history):

- Options: (a) a vision-capable model reads rendered page images, output is
  human-spot-checked; (b) install a local OCR engine (tesseract), then human correct;
  (c) manual typing from rendered images.
- Recommended default: **(a)** — no OCR engine is installed today, PyMuPDF already
  renders pages to PNG, and a human spot check is mandatory in every option
  (section 13, R1). Choose (b) if offline transcription or repeatability without a
  service matters more than setup cost; (c) only for short lessons.

## 13. Risks and mitigations

| Id | Risk | Mitigation |
| --- | --- | --- |
| R1 | Vision/OCR transcription errors on a scanned textbook produce wrong characters, pinyin or answers | Human spot check per lesson against the scan; page references on every item; JSON schema and content validation in CI; deterministic answer-checking tests (M2) |
| R2 | Google Drive link rot or changed access without auth breaks audio and material lookups | Do not depend on Drive at runtime; mirror the lesson audio (D5) and record the manifest in the repository; treat Drive IDs as provenance only |
| R3 | Textbook copyright: mirroring audio or publishing derived content may exceed permitted use | Never commit or redistribute the PDF or page images; store only derived study data; confirm redistribution before mirroring audio (D5); fallback is private storage (D5 option c) |
| R4 | CC-CEDICT share-alike: derived dictionary data must carry attribution and the same licence; `hanzi-writer-data` has its own licence derived from Arphic fonts | Attribution file included; dictionary-derived data marked CC BY-SA 4.0; `hanzi-writer-data` licence verified before bundling (M4 gate) |
| R5 | LLM hallucinations could enter content or corrupt answers | Authority boundary in section 9.3: proposals are pending until human approval; schedule state is never LLM-written; tests cover accepted answers only |
| R6 | LLM cost and latency | No LLM in M1; on-demand calls only; D2 keeps keys out of the repo; usage counted locally |
| R7 | Scope creep from the wider Drive material (听力, HSK 2.0/3.0, YCT, 学生材料) | Non-goals in section 3.2; milestones gate new content; adding a folder requires a PRD change |
| R8 | A personal schedule silently drifts: cards pile up, sessions are skipped, due dates pass unnoticed | Due counts on the home screen; G2 adherence measured from the log; explicit "time per session" and "overdue" metrics (section 14); a missed-day warning in the session summary |
| R9 | PWA storage cleared by the browser loses progress | JSON export (US-6, N7) and an exported-at reminder; M3 sync if D3 chooses it |
| R10 | Performance budget breached by framework or dictionary payloads | 100KB JS target on the review screen (N4); dictionary lookups stay in the pipeline, not shipped on the review screen |

## 14. Metrics

### 14.1 Product and learning metrics

| Metric | Definition | Source |
| --- | --- | --- |
| Review adherence | Days with a completed session ÷ days in the window; plus due reviews completed within 24 hours ÷ due reviews | Review log |
| Retention (7 and 30 days) | First-attempt correct rate on cards answered at that interval | Review log |
| Lessons completed | Lessons whose vocab, text, grammar and exercises are all marked complete | Progress state |
| Time per session | Median and total minutes per completed session against the D7 target | Session records |
| Exercise accuracy by type | Correct first attempts ÷ attempts, split by exercise kind and card type (flashcard vs cloze) | Review log |
| Overdue backlog | Count of cards past due and oldest overdue age | Card states |

### 14.2 Instrumentation

Every review answer is appended to an append-only log entry containing card id,
card type, lesson id, timestamp, rating, elapsed milliseconds, first-attempt-correct
flag and scheduler version. Session start/end events record duration and device.
Export writes the log and card states together so metrics stay reconstructible
offline. No third-party analytics.

### 14.3 Warning

Metric hygiene is part of the design:

- Vanity metrics (installs, total cards created, streak badges) are not tracked and
  must not be shown as progress. Only adherence, retention, completion and time are
  shown.
- Optimising for FSRS prediction accuracy (log loss, RMSE, AUC) is explicitly *not*
  a product goal. Those numbers measure the model, not the learner (section 4.1), and
  the scheduler is tuned only by documented configuration choices, never by
  differentiability into product goals.

## 15. Out of scope and future ideas

- Anki-compatible export/import, so the schedule can move between tools.
- Additional lessons beyond Lesson 18 halfway, and 听力 Hanyu Tingli Jiaocheng audio
  as listening practice.
- HSK 2.0 and HSK 3.0 deck mapping, YCT decks, and the 学生材料 presentations.
- Automatic pronunciation scoring and speech synthesis for model sentences.
- Multi-user support, classroom features, sharing decks.
- A second target language.
- Native wrappers for the PWA store listings.

## 16. Appendix: source URLs

- Kim, S. K., & Webb, S. (2022), *Language Learning*:
  https://onlinelibrary.wiley.com/doi/10.1111/lang.12479
- Latimier, A., Peyre, H., & Ramus, F. (2021), *Educational Psychology Review* 33,
  959–987: https://link.springer.com/article/10.1007/s10648-020-09572-8
- Kim, S. K., & Webb, S. (2023), *Modern Language Journal*:
  https://doi.org/10.1111/modl.12879
- Edmonds, Gerbier et al. (2021), *Lexis*:
  https://journals.openedition.org/lexis/5652
- A state-of-the-art review of distribution-of-practice effects on L2 learning (ERIC
  EJ1365275): https://files.eric.ed.gov/fulltext/EJ1365275.pdf
- Edge et al. (2012), Tip Tap Tones, MobileHCI:
  https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/edge-MobileHCI2012-tiptaptones.pdf
- Optimizing L2 phonetic learning, *Studies in Second Language Acquisition*:
  https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/optimizing-l2-phonetic-learning/1DF617B31C08FE04252E293B83481493
- Library, hosting and prior-art entries are listed with identifiers, licences and
  verdicts in `docs/state-of-the-art.md` sections 2–7 and 10.
