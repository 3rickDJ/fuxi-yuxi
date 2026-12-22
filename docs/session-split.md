# Session split ownership contract

Two Pi sessions work in this repository at the same time. This contract fixes who
may write which paths.

| Path surface | Owner session | Mode |
| --- | --- | --- |
| `docs/**` | Architecture session (this one) | write |
| `apps/**`, `scripts/**`, `package.json`, lockfile, `content/schema/**` | Architecture session | write |
| `content/lessons/**` | Content session | write (sole writer; architecture session reads, validates and commits) |
| Everything else | Architecture session | architecture: write; content session: read-only |

## Rules for the content session

- Never edit outside `content/lessons/**`.
- Never edit `docs/**`. If you need a schema or template change, write a short
  `## Needs from architecture` block at the very top of your own content file
  instead.
- Never run repository-wide formatters or installs.
- Never commit, push or otherwise operate git. The architecture session owns git
  and commits the content files.
- Read `docs/prd.md` and `docs/state-of-the-art.md` as the shared contract. The
  architecture session's decisions recorded in `docs/prd.md` §12 win over anything
  the content session assumed.
- One file is never written by both sessions, so no merge conflict is possible by
  construction. The architecture session does not edit `content/lessons/**`; it
  only reads, validates and commits those files.

## What the content session produces

For each assigned lesson (starting with lessons 17 and 18), produce one Markdown
file under `content/lessons/` following `docs/lesson-content-template.md` exactly:
metadata and page ranges, full text with pinyin and Spanish translation, the
vocabulary table, language points, reading-aloud items, exercises with answers and
justifications, and a completed spot-check checklist for the human to tick. Keep
the template's section order and headings so lessons 17 and 18 come out in one
consistent shape.
