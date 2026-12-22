# State of the art: what exists, what to adopt, what to build

Project: fuxi-yuxi (复习 "review" + 预习 "preview").
Status: Draft v0 — 2026-12-22.
Companion document: `docs/prd.md` (requirements, milestones, open decisions).

## 1. Purpose and method

This survey answers one question: which existing research, libraries, products and
hosting options should fuxi-yuxi adopt instead of reinventing, and which parts must
we build ourselves.

Rules followed here:

- Every claim about an external project or study comes from a source listed in
  section 10, with the URL recorded next to the claim. Nothing else is asserted.
- Where a number could not be checked against the primary source in this pass, the
  text says "unverified" instead of guessing.
- Verdicts use these labels: **ADOPT** (use as a dependency or as a direct design
  constraint), **WRAP** (use behind our own thin layer), **DEFER** (a viable option
  deliberately postponed to a later milestone; not used now), **REFERENCE ONLY**
  (read, learn the pattern, write our own), **REJECT** (explicitly do not use), and
  **OPEN** (the choice belongs to an open decision in `docs/prd.md` §12; the row
  names the recommended option but is not a decision).
- Star counts, download counts and versions are the figures captured in the
  research pass on 2026-12-22. They are maturity signals, not quality claims.

## 2. Scheduling engine

| Item | What it is | License | Maturity signal | Verdict |
| --- | --- | --- | --- | --- |
| `fsrs` crate | Rust implementation of FSRS (Free Spaced Repetition Scheduler), with `Scheduler`, `Optimizer` and a simulator; derives from the DSR (Difficulty-Stability-Retrievability) model | BSD-3-Clause | crates.io v7.0.0, ≈562k total downloads; repo `open-spaced-repetition/fsrs-rs` ≈480 stars | **DEFER** — no Rust toolchain in M1–M2 (PRD D4); its functionality reaches us through `ts-fsrs` and, later, the optimizer binding over `fsrs-rs` |
| `ts-fsrs` | Official TypeScript port of FSRS by `open-spaced-repetition`; browser scheduler. Exposes the FSRS-7 model through `FSRS7Model`, with FSRS-3…FSRS-6 still available | MIT | npm v6.0.1, ≈484k weekly downloads | **ADOPT** — the browser scheduler for M1–M2 (PRD D4); runs in the browser with no Rust toolchain |
| `@open-spaced-repetition/binding` | napi-rs binding over `fsrs-rs` for personal parameter optimization; documented by the `ts-fsrs` optimizer guide | Not verified in this pass | Public beta | **WRAP/DEFER** — deferred option for personal parameter optimization (PRD D4); adopted only when optimization is scheduled, and then as a dependency rather than code we write |
| `srs-benchmark` | Benchmark harness on ≈727M reviews from 10,000 Anki users; metrics are log loss, binned RMSE and AUC | n/a (research artifact) | Reported by the open-spaced-repetition project | **REFERENCE ONLY** — read its protocol for how we evaluate scheduling choices, but it does not ship a product feature |
| `fsrs4anki` wiki benchmark | Older published comparison of FSRS against Anki's SM-2 | n/a (documentation) | Historical baseline | **REFERENCE ONLY** — useful only as historical context for the numbers in section 2.1 |

### 2.1 What the scheduler benchmarks do and do not say

Reported figures, quoted as given:

- `srs-benchmark`, FSRS-7 recency (100 epochs): log loss 0.3363, RMSE(bins)
  0.05764, AUC 0.7243.
- `fsrs4anki` wiki, FSRS 4.5.1: log loss 0.37, R² 0.73, RMSE 4.0%, against the SM-2
  baseline of 0.55 log loss and 18.5% RMSE.

These metrics measure how well a model predicts whether a learner will recall an
item at a given moment. They are not evidence that using FSRS produces better
learning outcomes than another schedule; that would require a randomised study of
learning gains, which is not what these benchmarks report. We adopt FSRS through
`ts-fsrs` (the Official TypeScript port) because it is a correct, maintained,
permissively licensed implementation of a defensible model, not because prediction
accuracy implies learning gains.

## 3. Evidence base for the learning design

| Source | What it is | License | Maturity signal | Verdict |
| --- | --- | --- | --- | --- |
| Kim & Webb (2022), *Language Learning* | Meta-analysis of spaced practice in second-language learning: 98 effect sizes from 48 experiments, N=3,411; spaced practice beat massed practice; longer spacing was better on delayed posttests; nine empirically motivated moderators were examined | n/a (published research) | Peer-reviewed meta-analysis, 48 experiments | **ADOPT** — design constraint: default review schedule must space items and favour longer gaps for material that only needs to be retained long-term |
| Latimier, Peyre & Ramus (2021), *Educational Psychology Review* 33, 959–987 | Meta-analytic review of spacing out retrieval-practice episodes: 29 studies; spaced retrieval practice improved retention | n/a | Peer-reviewed meta-analysis, 29 studies | **ADOPT** — design constraint: review is retrieval (answer from memory), never re-reading, and every review state feeds the scheduler |
| Kim & Webb (2023), *Modern Language Journal* | Spacing effects differ by vocabulary learning activity: fill-in-the-blanks (cloze) and flashcards are not interchangeable | n/a | Peer-reviewed experiment | **ADOPT** — design constraint: two distinct card families (recognition/recall flashcards and cloze), scheduled separately rather than one generic card type |
| Edmonds, Gerbier et al. (2021), *Lexis* | Explanation of the distributed-practice effect and its relevance to L2 vocabulary teaching | n/a | Peer-reviewed journal article | **REFERENCE ONLY** — good framing for why intervals grow, but adds no mechanism we do not already get from section 3.1 |
| State-of-the-art review of distribution-of-practice effects on L2 learning (ERIC EJ1365275) | Review of distributed-practice evidence in L2 learning | n/a | ERIC-indexed review | **REFERENCE ONLY** — background for wording of learning claims in the PRD |
| Edge et al. (2012), "Tip Tap Tones", MobileHCI | Mobile tone-identification microtraining game for Mandarin; ≈25% improvement after an average of 71 minutes of play | n/a (Microsoft Research publication) | Peer-reviewed HCI paper with a working prototype | **ADOPT** — design constraint for the M4 tone drills: short tone-discrimination trials with immediate right/wrong feedback |
| "Optimizing L2 phonetic learning", *Studies in Second Language Acquisition* | Computer-aided feedback outperformed practice alone for L2 phonetic learning | n/a | Peer-reviewed journal article | **ADOPT** — design constraint: tone and pronunciation drills must return per-trial feedback; unguided repetition alone is the weaker condition |

### 3.1 What the evidence does not say

- Nothing here shows that FSRS on its own improves learning outcomes. FSRS is a
  scheduling model with measurable recall-prediction quality (section 2.1); the
  learning-outcome claims come from the spacing and retrieval literature in
  section 3, and from the activity-type finding, not from the scheduler.
- No source in this pass measures the effect of an LLM assistant on vocabulary
  retention. Anything we say about hints, corrections and generated items is a
  product hypothesis to be checked against the metrics in PRD §14, not a finding.
- No source here compares a web PWA against paper-and-audio study for this
  textbook. The comparison is out of scope.

## 4. Chinese language data and tooling

| Item | What it is | License | Maturity signal | Verdict |
| --- | --- | --- | --- | --- |
| CC-CEDICT (MDBG) | Community Chinese–English dictionary data | CC BY-SA 4.0 | Long-running community dictionary; used as a data source by several projects in section 7 | **ADOPT** — canonical meaning and pinyin source; attribution and share-alike obligations apply to any derived dictionary data we redistribute (PRD §13) |
| `jieba-rs` 0.12.1 | Chinese word segmentation in Rust, for splitting textbook sentences into tokens | MIT | crates.io v0.12.1 | **DEFER** — Rust crate; no Rust toolchain in M1–M2 (PRD D4), so the TypeScript content pipeline does not use it as-is; its segmentation approach is still the reference |
| `lindera-cc-cedict` 7.4.2 | CC-CEDICT morphological tokenizer (Lindera) | MIT | crates.io v7.4.2 | **REFERENCE ONLY** — alternative tokenizer reference; also Rust, so the tokenizer used by the TypeScript pipeline is settled by a spike in M2, not now, and we should not ship both |
| `haoxue-dict` | Rust CC-CEDICT dictionary plus segmenter | Not verified in this pass | No maturity signal captured in this pass | **REFERENCE ONLY** — read for data-structure ideas; not adopted until its licence and maintenance are checked |
| `hanzi-writer` | JavaScript library for stroke-order animation and stroke-order quizzes | MIT | Established library referenced by prior-art projects in section 7 | **ADOPT (M4)** — the only piece needed for handwriting practice; nothing to build |
| `hanzi-writer-data` | Per-character stroke data (from the Make Me a Hanzi project) | Licensed separately from `hanzi-writer`; derived from Arphic fonts | Widely consumed with `hanzi-writer` | **REFERENCE ONLY** — do not bundle until the data licence is verified; the library licence does not cover the character data |

## 5. Frontend stack and PWA

| Item | What it is | License | Maturity signal | Verdict |
| --- | --- | --- | --- | --- |
| Astro 5 | Static-first web framework with View Transitions | Not captured in the research pass (unverified in this pass) | Current major release | **ADOPT** — static-first output fits an offline-first study app, and islands keep per-screen JavaScript small (PRD §11) |
| `@vite-pwa/astro` | Astro integration for PWA generation, requires Astro 5+ | Not captured in the research pass | Requires Astro 5+, which we are using | **ADOPT** — this is the maintained path to an installable PWA on Astro 5 |
| `vite-plugin-pwa` / Workbox (`generateSW`) | Underlying service-worker generation | Not captured in the research pass | Transitive dependency of `@vite-pwa/astro` | **WRAP** — configured through `@vite-pwa/astro`; we do not call it directly |
| `astro-pwa-template` | Community starter for Astro + PWA | Not captured in the research pass | Community starter | **REFERENCE ONLY** — mine it for config patterns; do not fork a project skeleton for a two-file MVP |

## 6. Hosting and deployment

D1 in PRD §12 is answered: **Vercel**.

| Item | What it is | License | Maturity signal | Verdict |
| --- | --- | --- | --- | --- |
| Vercel | Hosting for static sites with zero configuration for Astro; official Astro Vercel adapter exists for SSR and edge features | n/a (hosted service) | Verified fact: zero-config Astro static deploy, official adapter | **ADOPT (decided, D1)** — zero-config Astro static deploy matches the M1 target and serves the mirrored lesson audio from `public/audio/` |
| DigitalOcean App Platform | PaaS supporting static sites, with a Rust buildpack and a Rust sample app | n/a (hosted service) | Verified fact: static sites plus Rust buildpack | **NOT CHOSEN (D1)** — the option that would keep a later Rust API service on one platform; no server is needed at M1 |
| AWS Amplify | Candidate named by the user | n/a (hosted service) | Not verified in this pass (unverified) | **NOT CHOSEN (D1)** — no specifics were verified in this pass |

## 7. Prior art: Mandarin spaced-repetition web apps

| Project | What it is | License | Maturity signal | Verdict |
| --- | --- | --- | --- | --- |
| `s-mberli/hsknest` | Self-hostable FSRS flashcard trainer, Mandarin-first, full New HSK 3.0 coverage | AGPL-3.0 | Small/early (single-digit to low-double-digit stars) | **REFERENCE ONLY** — the closest functional match, but AGPL-3.0 makes copying code into our codebase a licence decision we do not need to take; study its deck model and FSRS usage |
| `ominit/yiju` | Self-hosted, sentence-driven vocabulary unlocking with FSRS scheduling | MIT | Small/early (single-digit to low-double-digit stars) | **REFERENCE ONLY** — MIT would permit reuse, but the project is early and its "unlock words through sentences" idea is a pattern we can re-implement more cheaply than we can track an upstream; the sentence-token model is worth reading |
| `macklinhrw/remlang-web` | CC-CEDICT 120k-word dictionary + HSK decks + FSRS review + stroke-order writing + AI-generated graded readings; Next.js, tRPC, Drizzle, Postgres | GPL-3.0 | Small/early (single-digit to low-double-digit stars) | **REFERENCE ONLY** — feature parity with our whole roadmap in one codebase, but GPL-3.0 and a heavier stack than our M1 needs; read its AI-reading prompt design and stroke-order integration |
| `BunnyApocalypse/yutu-chinese` | Installable PWA, write-from-memory character practice, spaced repetition, offline, no account | GPL-3.0 | Small/early (single-digit to low-double-digit stars) | **REFERENCE ONLY** — confirms the PWA + offline + no-account shape is achievable; GPL-3.0 blocks code reuse |
| `cdrc1103/hanyu-mcp` | MCP-native vocabulary app: an AI assistant pushes words into an SM-2 deck; mobile PWA | Not verified in this pass | Small/early (single-digit to low-double-digit stars) | **REFERENCE ONLY** — the assistant-proposes-words flow is a useful reference for M3's human-approved generation; SM-2 scheduling is superseded by `fsrs` |

Summary of section 7: none of these is a mature drop-in platform. Their value is in
patterns (sentence-driven unlocking, AI-assisted reading, stroke-order practice,
offline-first PWA shape) and in data models, not in wholesale adoption or forking.
Licences are the binding constraint: two of the projects are AGPL-3.0 or GPL-3.0,
so copying their code would impose copyleft on fuxi-yuxi; the MIT project is early
enough that depending on it is a larger risk than re-implementing the same idea.

## 8. Build vs adopt

| Capability | Adopt / wrap | Reference | Build ourselves |
| --- | --- | --- | --- |
| Scheduling intervals and retention model | `ts-fsrs` (browser; `FSRS7Model`) | `srs-benchmark` protocol | — |
| Personal parameter optimization | `@open-spaced-repetition/binding` (deferred, WRAP/DEFER) | `fsrs-rs` optimizer | — |
| Retention-prediction evaluation | — | Benchmark metrics only | — |
| Spacing, retrieval practice, activity type as design rules | — | Evidence in section 3 | Card generation rules and review flow that enforce them |
| Tone and pronunciation feedback | — | Tip Tap Tones, "Optimizing L2 phonetic learning" | Tone drill UI and audio items (M4) |
| Dictionary meanings and pinyin | CC-CEDICT | `haoxue-dict` internals | Dictionary extraction into lesson JSON |
| Sentence segmentation | `jieba-rs` 0.12.1 (Rust; deferred with the Rust toolchain, PRD D4) | `lindera-cc-cedict` 7.4.2 | Pipeline that maps tokens onto lesson vocab; TypeScript-pipeline segmentation settled in M2 |
| Stroke order | `hanzi-writer` (M4) | — | Nothing beyond configuration and data checks |
| App shell, routing, offline | Astro 5, `@vite-pwa/astro` | `astro-pwa-template` | All study screens, card UI, answer checking |
| Hosting | Vercel (decided, PRD D1) | — | Deploy config; build-time audio mirroring into `public/audio/` (D5) |
| Sync and LLM proxy | — | `hanyu-mcp` interaction shape | Optional API service (M3+), only if D2 or D3 chooses a server; Rust/Axum reconsidered only then (D4) |
| Progress storage and export | — (D3: local-only for M1–M2) | Anki-compatible export (future) | Progress store (`localStorage`/IndexedDB) and JSON progress format/export |
| Prior-art study apps | — | All five projects in section 7 | The application itself |

## 9. Gaps we do have to build

Nothing in the sources above provides these; they are our own work:

1. Structured lesson content for Hanyu Jiaocheng 1 下 lessons 17 and 18 (first half)
   extracted from a scanned PDF with no text layer, with source page references.
2. A reproducible pipeline that turns a page image into validated lesson JSON
   (segmentation, dictionary lookup, pinyin, audio manifest) — M2.
3. Answer checking for the 组句 sentence-building exercise and for typed input, with
   deterministic accepted/rejected rules and tests.
4. The review-card generation rules that map one vocab item onto several card types
   (recognition, recall, audio→meaning, cloze, sentence build).
5. The offline study UI: review screen, audio playback, sentence builder, progress
   persistence, JSON export.
6. Progress sync (M3 at the earliest, if a server is chosen later — D3 rules out
   server sync for M1–M2) and the optional API service.
7. An LLM integration that respects the authority boundary in PRD §9: the model
   proposes hints, corrections and candidate items; the learner and tests accept.
8. The audio manifest and the build-time mirroring step into `public/audio/` (D5
   answered: mirrored files are gitignored and not committed).
9. Learning metrics instrumentation and a dashboard (M4).

## 10. Sources

Only the research URLs below were verified by fetching them in this pass. Library and
product entries are identified by their package coordinates or repository slug
(crates.io `fsrs`, crates.io `jieba-rs`, repo `open-spaced-repetition/fsrs-rs`, and so
on); their project home pages were not fetched here.

- `fsrs` crate 7.0.0, BSD-3-Clause; repo `open-spaced-repetition/fsrs-rs`
- `ts-fsrs` 6.0.1, MIT — npm `ts-fsrs`, Official TypeScript port of FSRS by
  `open-spaced-repetition`; ≈484k weekly downloads; exposes FSRS-7 via `FSRS7Model`
  (FSRS-3…FSRS-6 available)
- `@open-spaced-repetition/binding` — napi-rs binding over `fsrs-rs` for personal
  parameter optimization, public beta; documented by the `ts-fsrs` optimizer guide
- `srs-benchmark`, repo `open-spaced-repetition/srs-benchmark`
- Kim, S. K., & Webb, S. (2022). The Effects of Spaced Practice on Second Language
  Learning: A Meta-Analysis. *Language Learning.*
  https://onlinelibrary.wiley.com/doi/10.1111/lang.12479
- Latimier, A., Peyre, H., & Ramus, F. (2021). A Meta-Analytic Review of the Benefit
  of Spacing out Retrieval Practice Episodes on Retention. *Educational Psychology
  Review* 33, 959–987. https://link.springer.com/article/10.1007/s10648-020-09572-8
- Kim, S. K., & Webb, S. (2023). Does spaced practice have the same effects on
  different second language vocabulary learning activities? Fill-in-the-blanks versus
  flashcards. *Modern Language Journal.* https://doi.org/10.1111/modl.12879
- Edmonds, Gerbier et al. (2021). Understanding the distributed practice effect and
  its relevance for the teaching and learning of L2 vocabulary. *Lexis.*
  https://journals.openedition.org/lexis/5652
- A state-of-the-art review of distribution-of-practice effects on L2 learning
  (ERIC EJ1365275). https://files.eric.ed.gov/fulltext/EJ1365275.pdf
- Edge et al. (2012). Tip Tap Tones: Mobile Microtraining of Mandarin Sounds.
  MobileHCI 2012, Microsoft Research.
  https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/edge-MobileHCI2012-tiptaptones.pdf
- Optimizing L2 phonetic learning. *Studies in Second Language Acquisition.*
  https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/optimizing-l2-phonetic-learning/1DF617B31C08FE04252E293B83481493
- CC-CEDICT (CC BY-SA 4.0, MDBG) — dictionary data; licence stated by MDBG
- `jieba-rs` 0.12.1, MIT — crates.io `jieba-rs`
- `lindera-cc-cedict` 7.4.2, MIT — crates.io `lindera-cc-cedict`
- `haoxue-dict` — Rust CC-CEDICT dictionary and segmenter (licence unverified)
- `hanzi-writer`, MIT; `hanzi-writer-data`, separate licence derived from Arphic fonts
- Astro 5; `@vite-pwa/astro` (requires Astro 5+); `vite-plugin-pwa` / Workbox
  (`generateSW`); community `astro-pwa-template` starter
- Vercel (zero-config Astro static deploy, official Astro adapter); DigitalOcean App
  Platform (static sites plus Rust buildpack / Rust sample app); AWS Amplify
  (candidate, specifics unverified)
- Prior art repositories: `s-mberli/hsknest` (AGPL-3.0), `ominit/yiju` (MIT),
  `macklinhrw/remlang-web` (GPL-3.0), `BunnyApocalypse/yutu-chinese` (GPL-3.0),
  `cdrc1103/hanyu-mcp` (licence unverified)
