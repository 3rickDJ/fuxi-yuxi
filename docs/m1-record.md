# M1 milestone record — fuxi-yuxi

Branch: `feat/m1-pwa`. Scope: Milestone M1 (MVP) as defined in `docs/prd.md` §7 and
`odd/tasks/m1-pwa.md`. Status: **closed — 7 of 8 `docs/prd.md` §7.3 criteria
verified, criterion 6 pending the owner's on-device install**.

## Decisions D1–D8

Answers copy `docs/prd.md` §5.1 / §12.

| Id | Decision | Answer |
| --- | --- | --- |
| D1 | Deployment target | **Vercel** — zero-configuration Astro static deploy and an official Astro adapter cover M1 immediately, and Vercel serves the mirrored lesson audio from `public/audio/` (D5). |
| D2 | LLM integration mode | **No LLM in M1.** At M3 the assistant uses a bring-your-own-key call made from the browser (the key is stored locally in the browser, with no server). A server proxy is only reconsidered if D3 later adds sync. |
| D3 | Progress storage and sync | **Local-only with JSON export for M1–M2; server sync deferred to M3 at the earliest** — local storage is one writer, needs no authentication, and user story US-6 already gives the learner a portable backup. |
| D4 | Rust depth | **TypeScript-first for M1–M2; no Rust toolchain in the MVP.** Scheduling runs in the browser with `ts-fsrs` (v6.0.1, FSRS-7 model). Rust stays a deferred option, and when it arrives it arrives as a dependency (`@open-spaced-repetition/binding` for personal parameter optimization), not code we write. |
| D5 | Audio hosting | **Mp3s stay sourced from the public Google Drive as the origin of truth, but are not streamed from Drive at runtime.** Lesson JSON carries audio references by Drive file id plus a relative local path; a content-pipeline step downloads the referenced files into `public/audio/` (gitignored, not committed) before dev/build, and Vercel serves them from the deployment. |
| D6 | Learner-facing language | **Chinese-first UI with progressive disclosure of help.** Default interface language is Chinese; gloss/translation/pinyin help is hidden until requested; help language is Spanish or English (default Spanish); help is revealed by hovering longer than a configurable threshold (default 1.5 s) or holding a key; answers stay hidden until a recall attempt is made. Repository documentation stays English. |
| D7 | Daily review target minutes | **15 minutes per day.** |
| D8 | Transcription method for the scanned pages | **Both automatic methods combined:** a vision-capable model reads PyMuPDF-rendered page PNGs and local OCR (tesseract with `chi_sim`) produces a second automatic pass. The passes are reconciled, and a human spot check remains mandatory before a lesson is verified; the pipeline is automatic-first. |

## Exit criteria (`docs/prd.md` §7.3)

| # | Criterion (short) | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Lesson JSON validates against §10 schema and every item carries a source PDF page reference | Met (with recorded filename deviation) | `content/lessons/17-他在做什么呢.json` (id `lesson-17`) and `content/lessons/18-我去超市买东西.json` (id `lesson-18`) both report `valid (0 errors)` from `node scripts/validate-lessons.mjs`. Every sentence, exercise item and vocab row carries a positive-integer `sourcePage` (`fee2ab2`). Lesson 17 has 26 vocab rows, 22 sentences and 9 exercises (`ex-17-1`..`ex-17-9`). The PRD's `lesson-17.json` / `lesson-18.json` names are a recorded deviation — see Deviations. |
| 2 | Lesson 17 has all five exercise sections present, and at least the 组句 exercise is solvable in-app with answer checking | Met | Lesson 17 JSON carries all printed 练习 1–9 as `ex-17-1`..`ex-17-9` (`语音`, `替换`, `组句`, `给下列动词加上适当的宾语`, `看图说话`, `根据实际情况回答问题`, `交际会话`, `读后复述`, `写汉字`), including sentence-build `ex-17-3` with 6 items. In the browser offline proof, 组句 `ex-17-3-item-1` was solved (tokens `林老师/教/我们/阅读/和/听力`) and the deterministic checker returned `对` (`d274d2e`, `a482224`). |
| 3 | Every Lesson 17 vocabulary item has hanzi, pinyin, English gloss and an audio reference or visible missing-audio marker | Met | All 26 Lesson 17 vocab rows carry `hanzi`, `pinyin`, `english` and `audioRef` (e.g. `vocab-17-01` has `hanzi` 在, `pinyin` zài, English gloss, `audioRef` `17-3.mp3`, `sourcePage` 16). Eight mirrored mp3s serve the audio (9,355,590 bytes total), so no Lesson 17 item currently needs the missing-audio marker. |
| 4 | A ≥20-card session completes in the browser, with identical due dates after reload and export/import | Met | Browser run on the locally built app: 24 cards graded via 跳过+良好 (`已学 24`, `剩余 66`). Reload produced the identical stored fingerprint of card due dates + review log (hash `2269674668`). Export through the settings 导出进度 button produced 18,838 chars in `fuxi-yuxi-progress-2026-12-30.json`; localStorage was cleared, the same JSON imported through 导入进度, and the fingerprint matched the pre-reload one; UI reported `导入成功：24 张卡片，24 条复习记录`. |
| 5 | With the network disabled, a full session (review, audio, 组句) completes with no lost progress | Met (on the local build including `1d4a938`; production now matches it) | Local preview server stopped with the service worker still controlling the page; workbox precache held 46 entries including `/audio/17-1..4.mp3` and `/audio/18-1..4.mp3`. Reload was served from cache; `fetch('/audio/17-3.mp3')` returned 200 (909,478 bytes); one more card graded offline (reviews 24→25, `剩余 65`, `已学 25`); 组句 `ex-17-3-item-1` solved offline with checker `对`; the review audio badge showed `播放音频：17-3.mp3` enabled (no `音频不可用` after `1d4a938`) and clicking it left the status empty (playback resolved from precache). The deployed build now matches `1d4a938` after the production redeploy (see criterion 6). |
| 6 | App reachable at the D1 deployment target and installs as a PWA on mobile | **Not fully met — pending on-device install** | Reachable and live at `https://fuxi-yuxi-web.vercel.app` over HTTPS after the production redeploy: `/` → 200 `text/html`; `/manifest.webmanifest` unchanged — name 复习预习, `short_name`, `start_url /`, `display standalone`, `scope /`, `lang zh-CN`, icons `/icons/icon-192.png`, `/icons/icon-512.png`, `/icons/icon-maskable-512.png` (all three 200; `/icons/icon-512.png` rechecked 200); `/sw.js` → 200, 4,220 bytes, containing 8 audio precache entries (`audio/17-1..4.mp3`, `audio/18-1..4.mp3`); `/review` → 200, referencing `ReviewIsland.astro_astro_type_script_index_0_lang.DvousNCL.js` (the `1d4a938` build with the GET audio probe); `/audio/17-4.mp3` → 200 (2,188,433 bytes); `/lessons/lesson-17` → 200. HTTPS, manifest fields, icons, active service worker with fetch handler/offline precache and `start_url` in scope are verified. An actual install on a physical mobile device has **not** been observed; that remains the owner's one-tap step. |
| 7 | Review-screen JS bundle within the §11 budget or overage recorded with its cause | Met (overage recorded) | Measured from the current `apps/web/dist`; see Performance below. Entry scripts are 25,742 bytes raw / 9,718 bytes gzip; the complete review-route closure needed by `/review` is 134,868 bytes raw / 43,707 bytes gzip. The uncompressed closure exceeds the N4 under-100 KB target, and the cause is recorded below (`ts-fsrs` algorithm chunks plus inlined lesson JSON). |
| 8 | M1 record names the decisions D1–D8 that affected it and their answers | Met | This document: see the Decisions table above. |

## Task evidence T1–T7

| Task | Evidence (commits / live checks) |
| --- | --- |
| T1 — Astro 5 + PWA shell, Vercel static config | `88a6bdd` (shell), `37bede9` (Vercel root config), `9aa70bc` (audio mirror before Vercel build) |
| T2 — Lesson JSON schema and validator | `b4be9da` (schema + zero-dependency validator) |
| T3 — Content conversion and Drive audio mirror | `9f8ffc8` (Drive manifest/resolve + `fetch-audio`), `07262ab` (Lesson 17 md→JSON), `d60b340` (Lesson 18 integration), `aaf11dc` (fetch Lesson 17/18 audio in Vercel build), `fee2ab2` (`sourcePage` on every item + validation gate in `sync-lessons`) |
| T4 — Review engine: cards, FSRS-7 scheduling, storage, export/import | `c51181d` (cards, fsrs scheduler/store, export/import), `ea5ba33` (settings/export-import UI, lesson browser) |
| T5 — Chinese-first review UI, progressive disclosure, help settings, audio | `76b435c` (Chinese-first review, progressive disclosure, audio), `a482224` (checklist exercises), `1d4a938` (offline audio: precache + GET probe) |
| T6 — 组句 exercise and deterministic answer checking | `d274d2e` (answer-check + exercise island), `a482224` (checklist) |
| T7 — Deploy to Vercel and smoke check | Deployed and live at `https://fuxi-yuxi-web.vercel.app` over HTTPS, `/` returning 200 (verified live; see criterion 6 and Verification evidence). A production redeploy after `1d4a938` was run and verified live (`/sw.js` 4,220 bytes with 8 audio precache entries; `/review` serves `ReviewIsland.astro_astro_type_script_index_0_lang.DvousNCL.js`). No deploy commit; the earlier "deploy/smoke pending owner account" state in `apps/web/README.md` is superseded by these live checks. |

## Performance (criterion 7 / N4)

Budget wording (`docs/prd.md` §11 N4): "Performance budget: target under 100KB of
JavaScript for the review screen. Exceeding it requires a recorded reason in the
milestone record."

Measured from the current built `apps/web/dist` (build present and current: 57 web
tests pass; `npm run build` produced 6 pages, PWA precache 50 entries (9426.72 KiB),
`dist/sw.js` 4,220 bytes). Raw bytes are file sizes from `dist/_astro/`; gzip sizes
are `gzip -9 -c <file> | wc -c`.

### (i) Review-route entry scripts (`dist/review/index.html`)

| File | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| `_astro/ClientRouter.astro_astro_type_script_index_0_lang.B1s6EZz0.js` | 15,366 | 5,363 |
| `_astro/ReviewIsland.astro_astro_type_script_index_0_lang.DvousNCL.js` | 9,621 | 3,834 |
| `_astro/BaseLayout.astro_astro_type_script_index_0_lang.ewfYByKO.js` | 755 | 521 |
| **Entry subtotal** | **25,742** | **9,718** |

(The route also links `/_astro/index.BdpZOXsl.css`, which is CSS, not JavaScript.)

### (ii) Complete review-route JS closure needed by `/review`

Entry scripts from (i) plus the chunks they import and the dynamic imports actually
needed by `/review`:

| File | Raw bytes | Gzip bytes | Role |
| --- | ---: | ---: | --- |
| Entry scripts from (i) | 25,742 | 9,718 | Router, review island, layout/SW registration |
| `_astro/disclosure.CMlnwi5_.js` | 52,066 | 14,500 | Progressive-disclosure logic **and embedded Lesson 17 JSON data** |
| `_astro/help-settings.DNdYxAPh.js` | 685 | 403 | Help-language settings |
| `_astro/fsrs-6.DlQQnri0.js` | 43,009 | 13,181 | `ts-fsrs` shared FSRS-6 core/models |
| `_astro/fsrs-7.D7beu5k_.js` | 6,508 | 2,832 | FSRS-7 algorithm dynamically imported by the scheduler |
| `_astro/preload-helper.BlTxHScW.js` | 1,110 | 678 | Vite dynamic-import helper |
| `_astro/workbox-window.prod.es5.BBnX5xw4.js` | 5,748 | 2,395 | Dynamic import in `BaseLayout` for service-worker registration |
| **Closure total** | **134,868** | **43,707** | |

Lesson-data chunks emitted by the build:

- `_astro/disclosure.CMlnwi5_.js` — 52,066 raw / 14,500 gzip — carries the Lesson 17
  lesson JSON and is part of the `/review` closure.
- `_astro/18-我去超市买东西.BrGElB6H.js` — 55,314 raw / 14,312 gzip — carries the
  Lesson 18 lesson JSON; it is loaded on the lesson/exercise routes, **not** by
  `/review`.

Additional emitted `ts-fsrs` algorithm chunks not needed by `/review` (the app
schedules with FSRS-7 only):

| File | Raw bytes | Gzip bytes |
| --- | ---: | ---: |
| `_astro/fsrs-3.CN0lacyy.js` | 3,630 | 1,702 |
| `_astro/fsrs-4.BdDQX3ts.js` | 3,669 | 1,721 |
| `_astro/fsrs-4dot5.Dfou9Hs4.js` | 3,807 | 1,796 |
| `_astro/fsrs-5.Dt5gRAPm.js` | 4,327 | 1,919 |
| **Unused-FSRS subtotal** | **15,433** | **7,138** |

All six emitted FSRS chunks (`fsrs-3`, `fsrs-4`, `fsrs-4dot5`, `fsrs-5`, `fsrs-6`,
`fsrs-7`) total 64,950 raw / 23,151 gzip.

### Overage and cause

Reading 100KB as 100,000 uncompressed bytes (or 102,400), the complete review-route
closure of 134,868 uncompressed bytes exceeds the N4 target by 34,868 (or 34,468)
bytes; the entry scripts alone (25,742 raw / 9,718 gzip) and the gzipped closure
(43,707 gzip) are under 100KB.

Recorded cause of the overage:

1. `ts-fsrs` bundles every algorithm version as separate chunks — `fsrs-3`,
   `fsrs-4`, `fsrs-4dot5`, `fsrs-5`, `fsrs-6`, `fsrs-7` — even though the app
   schedules with FSRS-7 only. The shared `fsrs-6` chunk (43,009 raw / 13,181 gzip)
   is in the `/review` closure and `fsrs-7` (6,508 raw / 2,832 gzip) is dynamically
   imported; the other four (15,433 raw / 7,138 gzip) are emitted but unused.
2. Lesson JSON is bundled into client chunks rather than fetched as a data asset:
   `disclosure.CMlnwi5_.js` (52,066 raw / 14,500 gzip) embeds the Lesson 17 JSON and
   is imported by the review island. The separate Lesson 18 chunk
   (`18-我去超市买东西.BrGElB6H.js`, 55,314 raw / 14,312 gzip) is not loaded by
   `/review`.

## Verification evidence

Tests and static checks:

- `node --test scripts/*.test.mjs` → 44 pass, 0 fail.
- `node scripts/validate-lessons.mjs` → both lessons `valid (0 errors)`.
- `cd apps/web && npm test` → 57 pass, 0 fail.
- `cd apps/web && npm run build` → 6 pages; PWA precache 50 entries (9426.72 KiB);
  `dist/sw.js` 4,220 bytes.

Lesson content:

- `content/lessons/17-他在做什么呢.json` (id `lesson-17`) and
  `content/lessons/18-我去超市买东西.json` (id `lesson-18`) validate.
- Every sentence, exercise item and vocab row now carries a positive-integer
  `sourcePage`.
- Lesson 17 has 26 vocab rows, each with hanzi + pinyin + english + `audioRef`,
  and 9 exercises `ex-17-1`..`ex-17-9` including sentence-build `ex-17-3` with
  6 items.

Browser proof on the locally built app (`astro preview` at `127.0.0.1:4321`,
service worker active, then the preview server stopped so no network source
remained):

- Graded 24 cards via 跳过+良好 (`已学 24`, `剩余 66`); reload produced the identical
  stored fingerprint (card due dates + review log, hash `2269674668`).
- Exported progress via the settings 导出进度 button (18,838 chars, filename
  `fuxi-yuxi-progress-2026-12-30.json`), cleared localStorage, imported the same
  JSON through the 导入进度 input → fingerprint identical to the pre-reload one;
  UI reported `导入成功：24 张卡片，24 条复习记录`.
- Offline proof (preview server down, SW controlling, workbox-precache cache had
  46 entries including `/audio/17-1..4.mp3` and `/audio/18-1..4.mp3`): page reload
  served from cache; `fetch('/audio/17-3.mp3')` → 200 (909,478 bytes); graded one
  more card offline (reviews 24→25, `剩余 65`, `已学 25`); solved 组句
  `ex-17-3-item-1` offline (token order `林老师/教/我们/阅读/和/听力` → checker `对`);
  review audio badge showed `播放音频：17-3.mp3` enabled with no `音频不可用` after
  the `1d4a938` fix, and clicking it kept the status empty (playback resolved from
  the precache). Before that fix the card wrongly showed `音频不可用` offline
  because the availability probe used `fetch` HEAD, which Workbox's precache route
  never answers.

Deployed site checks after the production redeploy (`https://fuxi-yuxi-web.vercel.app`):

- `/` → 200 `text/html`; `/review` → 200; `/lessons/lesson-17` → 200.
- `/manifest.webmanifest` unchanged → name 复习预习, `short_name`, `start_url /`,
  `display standalone`, `scope /`, `lang zh-CN`, icons `/icons/icon-192.png`,
  `/icons/icon-512.png`, `/icons/icon-maskable-512.png` (all three 200).
- `/sw.js` → 200, 4,220 bytes, containing 8 audio precache entries
  (`audio/17-1..4.mp3`, `audio/18-1..4.mp3`).
- `/review` references `ReviewIsland.astro_astro_type_script_index_0_lang.DvousNCL.js`
  (the build with the GET audio probe from `1d4a938`).
- `/audio/17-1.mp3` → 200 (1,279,791 bytes); `/audio/17-4.mp3` → 200
  (2,188,433 bytes); `/icons/icon-512.png` → 200.

Audio mirror and precache:

- 8 mirrored mp3s totalling 9,355,590 bytes; largest `17-4.mp3` is 2,188,433 bytes.
- Workbox `maximumFileSizeToCacheInBytes` set to 3 MiB in `1d4a938` so the 2 MiB
  default does not exclude `17-4.mp3`.

## Known deviations and limits

- **Criterion 6 (installs as a PWA on mobile):** the site is reachable at the D1
  Vercel target over HTTPS and all installability inputs were verified live (HTTPS,
  manifest fields, 192/512/maskable icons, active service worker with fetch
  handler/offline precache, `start_url` in scope). An actual install on a physical
  mobile device has **not** been observed yet; it is the owner's one-tap step. The
  criterion 6 checkbox in `docs/prd.md` §7.3 stays unchecked with this note.
- **Lesson filename deviation:** the PRD text names `content/lessons/lesson-17.json`
  and `lesson-18.json`; the repository ships them as
  `content/lessons/17-他在做什么呢.json` and `18-我去超市买东西.json` (lesson ids are
  `lesson-17` / `lesson-18`). The files were not renamed.
- **No CI workflow and no root `package.json`:** test commands are documented in
  `scripts/README.md` and `apps/web/README.md`.
- **Audio reference granularity:** audio references are file-level (no per-word
  timestamps). Content spot-check checkboxes inside the lesson `.md` files are the
  content session's and remain unchecked; `content/lessons/*.md` still list
  "Needs from architecture" items.
- **Production build:** production serves the `1d4a938` build (`/sw.js` 4,220
  bytes, 8 audio precache entries), verified live after the production redeploy.

## Work-unit slice boundaries

- `fee2ab2` holds the content-pipeline unit: 787 authored changed lines, the
  majority regenerated lesson JSON (+20 `sourcePage` sentences / 55 exercise items
  in Lesson 17 and +17 / 59 in Lesson 18), plus the schema/validator/sync updates.
- `1d4a938` holds the offline-audio unit: the Astro config precache/3 MiB cap, the
  review route's GET availability probe, and the new `audio-availability` lib and
  tests.
- This docs commit is the close-out slice: `docs/m1-record.md`, the `docs/prd.md`
  §7.3 checklist, `odd/tasks/m1-pwa.md` and `apps/web/README.md`.
