# M1 — Installable Chinese-first review PWA (fuxi-yuxi)

Branch: `feat/m1-pwa` · Status: closed — 8/8 §7.3 criteria verified

fuxi-yuxi M1 is a static Astro PWA that schedules reviews with ts-fsrs.

## Specs

S1 — The app exists to review, preview ahead and learn Chinese: "este proyecto lo quiero para repasar y adelantar y aprender chino porfa" (docs/prd.md §3).

S2 — Initial content scope is Lesson 17 complete and Lesson 18 through its first half: "17 y la 18\n17 completa 18 hasta la primera mitad" (docs/prd.md §2.1, §7.1).

S3 — Build the fast, simple path: "quiero rapido y facil"; the stack is TypeScript-first with no Rust toolchain in M1 (D4, docs/prd.md §9.1).

S4 — Lessons are validated JSON under `content/lessons/` with the fields and source-page rules of docs/prd.md §10, and card generation is deterministic per §10.3 (recognition, audio→meaning and sentence-build cards in M1).

S5 — Scheduling runs in the browser through `ts-fsrs` wrapped in the shared TypeScript core; identical card state and ratings yield identical due dates, and card state plus review log persist in `localStorage` for a 15-minute daily session (D3, D7, docs/prd.md §9.1, §11 N5).

S6 — Progress exports as a single JSON file and imports back losslessly (D3, docs/prd.md §11 N7).

S7 — Audio answers "estan en el  drive que es lo mejor? desde drive o desde el json seamos pragmaticos y faciles": mp3s are mirrored at build time from public Drive file ids into a gitignored `public/audio/` and served by the deployment, never fetched from Drive at runtime; a missing reference renders a visible marker (D5, docs/prd.md §10.2).

S8 — Learner-facing experience is Chinese-first with progressive disclosure: "UI en chino pero con tool tips o si presionas una tecla se pone el tooltip o algo, bueno el tooltip en espanol o ingles configurable tal vez solo hover por mas de x segundos o fracciones quiero inmersion agresiva pero con ayuda y progressive disclousure para forzar active recall; o y quiero spaced repetition" (D6, docs/prd.md §11.1).

S9 — Help is hidden by default and revealed by hover ≥ 1.5 s, press-and-hold key, or touch long-press; help language is a setting between Spanish (default) and English; grading is offered only after help is revealed or the learner explicitly skips (docs/prd.md §11.1 a–f).

S10 — The 组句 sentence-building exercise accepts every listed expected answer and accepted alternative, rejects anything else deterministically, and reports misplaced tokens when determinable (docs/prd.md §6.2 US-4, §10.2).

S11 — The app is an installable Astro 5 PWA: "ya podriamos hacer WPA o progressive o asi", built with `@vite-pwa/astro` and able to complete a full session offline after first load (docs/prd.md §7.1, §11 N1–N2).

S12 — The app deploys statically to "Vercel" (D1) with mirrored audio served from `public/audio/`.

S13 — No AI assistance ships in M1: "sin LLM en M1" (D2); hints, corrections and sync are deferred to M3.

S14 — M1 is complete only when all eight exit criteria of docs/prd.md §7.3 are checked, including valid Lesson 17/18 JSON, a ≥20-card session with stable due dates across reload and export/import, an offline full session, and an installed PWA at the Vercel URL.

## Tasks

T1 · Scaffold the Astro 5 + PWA app shell under apps/web with the Vercel static config and a placeholder lesson · S3, S8, S11, S12 · gentle-ai-worker · commit: yes — 88a6bdd (shell), 37bede9 (Vercel root config), 9aa70bc (audio mirror before Vercel build)
T2 · Define the lesson JSON schema and the validating script under content/schema and scripts · S4 · gentle-ai-worker · commit: yes — b4be9da (schema + validator)
T3 · Build the content conversion that reads content/lessons/*.md into content/lessons/*.json, plus the Drive audio fetch script that mirrors mp3s into gitignored public/audio · S2, S4, S7 · gentle-ai-worker · commit: yes — 9f8ffc8 (Drive manifest/resolve + fetch-audio), 07262ab (L17 md→JSON), d60b340 (L18 integration), aaf11dc (fetch L17/L18 audio in Vercel build), fee2ab2 (sourcePage on every item + validation gate in sync-lessons)
T4 · Implement the review engine: ts-fsrs scheduling, deterministic card generation per docs/prd.md §10, localStorage persistence, JSON export/import · S4, S5, S6 · gentle-ai-worker · commit: yes — c51181d (cards, fsrs scheduler/store, export/import), ea5ba33 (settings/export-import UI, lesson browser)
T5 · Implement the Chinese-first review UI with progressive disclosure, help settings and the audio player per docs/prd.md §11.1 · S8, S9, S11 · gentle-ai-worker · commit: yes — 76b435c (Chinese-first review, progressive disclosure, audio), a482224 (checklist exercises), 1d4a938 (offline audio: precache + GET probe)
T6 · Implement the 组句 sentence-building exercise with deterministic answer checking and its tests · S10 · gentle-ai-worker · commit: yes — d274d2e (answer-check + exercise island), a482224 (checklist)
T7 · Deploy to Vercel and smoke check the docs/prd.md §7.3 exit criteria end to end (needs the owner's account) · S11, S12, S14 · gentle-ai-worker · commit: no — deployed live at https://fuxi-yuxi-web.vercel.app over HTTPS (200); earlier pending state superseded (see Log L6/L7)

## Log

L1 · Original request (user, verbatim): "este proyecto lo quiero para repasar y adelantar y aprender chino porfa, [file:///C:/Users/edejesusmoli/Downloads/Hanhu%2520Jiaocheng%25201%2520%25E4%25B8%258B.pdf.pdf] esta leccion en esto me quede y tenemos que apredner y asi esta todo en un drive [https://drive.google.com/drive/folders/1nPsSr1Ihhyn6AaYZ-_v4oap3ysGD-UNi?uuspdrive_link] necesitas algo para acceder de forma programatica? o no?"

L2 · Milestone and PRD request (user, verbatim): "quiero un PRD y que me vaysa preguntando con un milestone y o un goals y un mvp y asi y cosas que me ayudne que sean eficientes y que sean eficazes de programaticas o cosas interactiva quiero que se base en estudios cientificos sobre esto quisiera usar aws amplify o vercel o digitalocean para desplegar una app web que puedas conectar tu API por ejempl ode opencode opeanai y asi quiero ver el estado del arte a ver si ya hay algo que podamos usar como base, quisera la verdad algo con rust o con astro jaja; quiero algo base algo que saber estado del arte no reinventemos pero si usamos y si es necasario a mis necsidades reinventemos pero uigual y ya hay frameworks y mas en la web y ya podriamos hacer WPA o progressive o asi"

L3 · Owner decision answers (2026-12-22): D1 Vercel; D2 no LLM in M1; D3 local-only storage with JSON export; D4 TypeScript-first, Rust deferred; D5 audio mirrored at build time from the public Drive folder; D6 Chinese UI with progressive disclosure of Spanish/English help; D7 15 minutes/day; D8 vision model plus tesseract transcription with a mandatory human spot check. A second session writes `content/lessons/**` only (docs/session-split.md).

L4 · Continuation request (user, verbatim): "lets continue n i want to see the advancements while working".

L5 · Audit findings and fix units: the audit found two gaps after the first implementation pass — (1) lesson items (sentences, exercise items, tokens) did not carry/require a `sourcePage`, the validator was not wired into `sync-lessons`, and Lesson 18 had no conversion/validation test; (2) lesson audio was not cached for offline use and the review card's audio availability probe used `fetch` HEAD, which Workbox's precache route never answers. Two fix units landed: `fee2ab2` (content-pipeline unit: mandatory positive-integer `sourcePage` on every lesson item, validation gate in `sync-lessons`, Lesson 18 conversion/validation coverage) and `1d4a938` (offline-audio unit: audio precache with 3 MiB per-file cap + GET availability probe). This docs commit is the close-out slice.

L6 · Verification evidence: `node --test scripts/*.test.mjs` → 44 pass 0 fail; `node scripts/validate-lessons.mjs` → both lessons `valid (0 errors)`; `cd apps/web && npm test` → 57 pass 0 fail; `npm run build` → 6 pages, PWA precache 50 entries (9426.72 KiB), `dist/sw.js` 4,220 bytes. Browser proof on the local build: 24 cards graded, reload fingerprint identical (hash 2269674668), export/import round trip preserved the fingerprint (`导入成功：24 张卡片，24 条复习记录`); offline proof with the preview server stopped (SW precache 46 entries including /audio/17-1..4.mp3 and /audio/18-1..4.mp3, `/audio/17-3.mp3` 200, one more card graded offline, 组句 ex-17-3-item-1 solved with checker 对, `播放音频：17-3.mp3` enabled) on the `1d4a938` build after the `fee2ab2` content-pipeline unit. Live site checks at https://fuxi-yuxi-web.vercel.app: `/`, `/review`, `/lessons/lesson-17`, `/lessons/lesson-18`, `/sw.js` (3,684 bytes, pre-`1d4a938`), `/manifest.webmanifest` and its three icons, and `/audio/17-1.mp3` (1,279,791 bytes) all 200.

L7 · Deploy is done and verified: production at https://fuxi-yuxi-web.vercel.app serves the `1d4a938` build (`/sw.js` 4,220 bytes with 8 audio precache entries; `/review` serves `ReviewIsland.astro_astro_type_script_index_0_lang.DvousNCL.js`). The only remaining open item is criterion 6 — actual PWA install on a physical mobile device has not been observed; all installability inputs are verified live and the install is the owner's one-tap step. Full evidence is recorded in `docs/m1-record.md`.

L8 · Criterion 6 closed (2026-12-30): owner installed the PWA on their phone and confirmed ('ok final'); §7.3 fully ticked; M1 closed 8/8.
