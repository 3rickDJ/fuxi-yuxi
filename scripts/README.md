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
`sections` needs at least one entry), while `text`, `languagePoints`, per-item
`sourcePage`, `cedictId`, `gloss`, `hskLevel` and all `x-help` fields are optional.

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

Cross-references that are conventions only and are not yet checked by the
validator: `sections[].itemIds`, `audio[].sections`, `token.vocabId`,
`exercise.vocabIds`, and `exercise.section` matching a section id.

Note: the T1 placeholder sketch in `apps/web/src/data/placeholder-lesson.ts` uses
older PRD §10.1 names (`source.pdfPageRange`, `exercises[].kind`/`expected`,
`partOfSpeech`). This schema is the JSON contract: `sourcePages.pdf/book`,
`exercises[].type`/`items[].answer`/`accepted`, `vocab[].pos`.
