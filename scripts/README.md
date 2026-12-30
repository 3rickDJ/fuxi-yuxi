# Content scripts

## Validate lesson JSON

From the repository root:

```sh
# one file
node scripts/validate-lessons.mjs --file content/lessons/17.json

# every content/lessons/*.json (sorted by path); prints "no .json files found ..." when there are none
node scripts/validate-lessons.mjs
```

The CLI is zero-dependency Node 24 ESM. It reads `content/schema/lesson.schema.json`,
validates each file, prints one line per error as
`<json-path>: <message>` (for example `vocab[3].hanzi: expected string, got undefined`),
prints a one-line summary per file (`<path>: valid (0 errors)` or
`<path>: invalid (N error(s))`), and exits `0` when every file is valid and `1`
when any file is invalid or unreadable. Output is deterministic: errors are sorted
by path, then message. `--help` prints usage.

## Run the validator tests

```sh
node --test scripts/validate-lessons.test.mjs
```

The suite runs the real CLI as a child process against fixtures in
`scripts/__fixtures__/`: one valid full lesson (`valid-lesson.json`) and one
invalid fixture per rejected failure class (missing required field, wrong type,
empty `accepted`, unknown exercise type, duplicate item id, malformed audio ref,
audio ref to an undeclared file, reversed page range, unexpected property). Each
test asserts the exit code and the expected error fragment in the output.

## Audio (public Drive → gitignored `public/audio/`)

Audio mp3s are sourced from a public Google Drive folder as the origin of truth
(PRD §12 D5). Nothing is fetched from Drive at runtime: a build-time step mirrors
the referenced files into `apps/web/public/audio/`, which is gitignored by the
root `.gitignore` — **audio files are never committed**.

```sh
# 1. list the public Drive folder and write the manifest
node scripts/resolve-audio.mjs

# 2. mirror the manifest files into apps/web/public/audio/
node scripts/fetch-audio.mjs

# only Lesson 17, re-downloading existing files, into another directory
node scripts/fetch-audio.mjs --only 17- --force --dir /tmp/audio-check
```

`resolve-audio.mjs` reads the unauthenticated listing endpoint
`https://drive.google.com/embeddedfolderview?id=<FOLDER_ID>#list` for the two
textbook audio folders by default — 1下 `1OtnqKG1rO96JR0HSqzL6uZpsMIoJDjhi` and
1上 `13YKqt7ZpK_FCBPdM6Bvzfm35OwwuQWyy` — merges their files into
`content/audio/manifest.json` (override with repeated `--folder <id>`, output
override with `--out <path>`). `--from <html-file>` reads a single captured
listing instead of the network for offline tests (it defaults to the 1下 folder
when no `--folder` is given). Each entry is parsed from
`<div class="flip-entry" id="entry-<FILE_ID>">` plus its
`<div class="flip-entry-title">NAME</div>`. The manifest is deterministic: files
sorted by name, no timestamps, stable 2-space JSON, written temp-then-rename. A
network failure, an empty listing or a truncated listing exits non-zero and
writes nothing.

Manifest shape (`content/audio/manifest.json`):

```json
{
  "source": {
    "kind": "google-drive-public-folder",
    "folderId": "1OtnqKG1rO96JR0HSqzL6uZpsMIoJDjhi",
    "folderIds": [
      "1OtnqKG1rO96JR0HSqzL6uZpsMIoJDjhi",
      "13YKqt7ZpK_FCBPdM6Bvzfm35OwwuQWyy"
    ],
    "downloadUrlTemplate": "https://drive.google.com/uc?export=download&id={id}"
  },
  "files": [{ "file": "17-1.mp3", "driveId": "1mVaZG4YFnvdzCebCnla7gR8Ncs9brAGE" }]
}
```

`source.folderId` is the first/default folder and `source.folderIds` lists every
folder merged into the manifest; single-folder manifests omit `folderIds`.

`fetch-audio.mjs` downloads each entry from
`https://drive.google.com/uc?export=download&id=<DRIVE_ID>` (or the manifest's
`downloadUrlTemplate`), skips files that already exist and validate, writes temp
files then renames them, and checks that every file is larger than 1024 bytes and
starts with an ID3 tag or an MPEG frame sync. A failing file is reported by name
with its reason and its temp file removed; the run continues and exits non-zero
at the end. Flags: `--only <prefix>`, `--force`, `--dir <path>` (default
`apps/web/public/audio`; inside the repository only that gitignored directory is
accepted) and `--manifest <path>`.

Run the audio tests:

```sh
node --test scripts/audio.test.mjs
```

They use the real captured listing `scripts/__fixtures__/embeddedfolderview-mp3.html`
(plus `-empty.html` and `-truncated.html`) to pin the four Lesson 17 Drive ids and
manifest determinism, with a multi-folder merge test and a check that the committed
manifest covers lessons 1–20 with the per-lesson track counts and preserved
lessons 17/18 ids; they also exercise the magic check and the fetch CLI offline via
a `file://` download template.

## Markdown to JSON

Each lesson Markdown under `content/lessons/` (written to
`docs/lesson-content-template.md`) is converted to the sibling lesson JSON:

```sh
# writes content/lessons/17-他在做什么呢.json (same stem)
node scripts/md-to-lesson-json.mjs content/lessons/17-他在做什么呢.md

# explicit output path, or print JSON to stdout without writing a file
node scripts/md-to-lesson-json.mjs content/lessons/17-他在做什么呢.md --out /tmp/17.json
node scripts/md-to-lesson-json.mjs content/lessons/17-他在做什么呢.md --stdout
```

The converter is zero-dependency Node 24 ESM. It parses the metadata table, 课文 with
its 拼音 and Spanish translation, the 生词 table, 语言点, 朗读, all 练习 sections with
their 答案 Answers, and the 待核对 checklist. `audio[]` is filled from
`content/audio/manifest.json` using the Markdown's audio→section mapping; a
referenced file missing from the manifest is a hard error. An exercise item whose
answer or justification marks `unverified` gets `spotCheck: "unverified"`; items
without that marker get `"verified"`. Before writing, the CLI runs
`scripts/validate-lessons.mjs` on the produced JSON, so output is always
validator-clean. An unparseable block, missing required block, empty answer or
unrecoverable printed token list exits non-zero naming the source line.

Run the converter tests:

```sh
node --test scripts/md-to-lesson-json.test.mjs
```

They convert the real Lesson 17 and Lesson 18 Markdown, validate both and assert
they re-convert byte-identically to the committed JSON. They also assert the
vocabulary count, exercise answers/accepted lists, the 组句 erratum explanation,
the four 17-* audio manifest ids/section mapping, `unverified` spot-check
markers, per-item `sourcePage` values (including validator rejection when a
sentence, exercise item or token drops `sourcePage`), and check that the malformed
fixture `scripts/__fixtures__/malformed-lesson.md` fails loudly naming the section
and line.

## The schema is the contract

`content/schema/lesson.schema.json` (JSON Schema draft 2020-12) is the contract
between the content session's Markdown under `content/lessons/**` (written to
`docs/lesson-content-template.md`), the T3 converter that turns each Markdown
lesson into `content/lessons/<lesson>.json`, and the app that reads the JSON to
generate cards, play audio and check exercises. The schema fixes field names,
required vs optional fields, exercise types and answer shapes; the converter must
emit exactly this shape and the app must not invent fields outside it. Fields the
learner must not see before a recall attempt (pinyin, English/Spanish glosses,
translations, answers' pinyin/translation and explanations) carry
`"x-help": true` in the schema so the UI can hide them by default (PRD §11.1).
The required/optional split follows the schema's `required` arrays: the lesson
identity, `sourcePages`, `cardRules` and the `audio`/`sections`/`vocab`/`sentences`/`exercises`
arrays are required (`audio`, `vocab`, `sentences` and `exercises` may be empty;
`sections` needs at least one entry). Each `sentences[]` item, each
`exercises[].items[]` entry and every token object carry a required `sourcePage`.
Other per-item fields (`text`/`vocab` `sourcePage`, `cedictId`, `gloss`, `hskLevel`)
and all `x-help` fields are optional.

## Rules enforced by the validator outside JSON Schema

JSON Schema cannot express these, so `scripts/validate-lessons.mjs` enforces them
at runtime (only when the document is schema-valid):

- **Unique ids.** Every `id` in `sections[]`, `vocab[]`, `sentences[]`, `text[]`,
  `languagePoints[]`, `exercises[]` and `exercises[].items[]` must be unique across
  the whole lesson; a repeated id reports the first use path.
- **Audio references resolve.** Every non-null `audioRef` (on vocab, sentences or
  text lines) must name a file declared in `audio[].file` (the `#t=...` fragment is
  ignored for this check). `null` is valid and means the UI shows a missing-audio
  marker.
- **Page ranges are ordered.** `sourcePages.pdf`/`sourcePages.book` (lesson and
  sections) must have `start <= end`.
- **Item page references are present.** Every `sentences[]` item, every
  `exercises[].items[]` entry and every sentence/text token object must carry a
  positive integer `sourcePage` (the schema also requires the field).

Cross-references that are conventions only and are not yet checked by the
validator: `sections[].itemIds`, `audio[].sections`, `token.vocabId`,
`exercise.vocabIds`, and `exercise.section` matching a section id.

Note: the T1 placeholder sketch in `apps/web/src/data/placeholder-lesson.ts` uses
older PRD §10.1 names (`source.pdfPageRange`, `exercises[].kind`/`expected`,
`partOfSpeech`). This schema is the JSON contract: `sourcePages.pdf/book`,
`exercises[].type`/`items[].answer`/`accepted`, `vocab[].pos`.
