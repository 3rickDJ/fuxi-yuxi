# fuxi-yuxi web app

Astro 5 static PWA for reviewing and previewing Chinese lessons with `ts-fsrs`.

## Commands

Run from `apps/web`:

| Command | Action |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start the dev server at `http://localhost:4321` |
| `npm run build` | Build the static site to `dist/` |
| `npm run preview` | Preview the production build locally |

## Vercel deployment

- Project root directory: repository root (not `apps/web`)
- Framework preset: Astro (static output)
- Install command: `npm --prefix apps/web ci`
- Build command: `node scripts/fetch-audio.mjs --only 17- --manifest content/audio/manifest.json --dir apps/web/public/audio && node scripts/fetch-audio.mjs --only 18- --manifest content/audio/manifest.json --dir apps/web/public/audio && npm --prefix apps/web run build`
- Output directory: `apps/web/dist`

Root `vercel.json` records these settings. The Vercel project must be linked
from the repository root so the upload includes `scripts/`, `content/` and
`apps/web/`. Before Astro builds, the build command runs
`scripts/fetch-audio.mjs` from the repository root. It reads
`content/audio/manifest.json` and downloads the Lesson 17 and Lesson 18 audio
entries (`17-1.mp3` through `17-4.mp3` and `18-1.mp3` through `18-4.mp3`,
matched by the `17-` and `18-` prefixes in two `--only` runs) from the public
Google Drive folder into `apps/web/public/audio/`. That directory is gitignored
by the root `.gitignore` — **audio files are never committed** — and Astro copies
it into `apps/web/dist/audio/` so Vercel serves it statically from the
deployment.

If Google Drive is unreachable, returns an error, or serves a file that fails
the audio validation check, `fetch-audio.mjs` exits non-zero and the `&&` stops
the build before `npm --prefix apps/web run build`. The Vercel deployment fails
instead of publishing a site with missing or partial audio.

The actual Vercel project creation and deploy are tracked in T7 and require the
owner's account.
