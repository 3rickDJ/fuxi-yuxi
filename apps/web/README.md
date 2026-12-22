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

- Project root directory: `apps/web`
- Framework preset: Astro (static output)
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

`vercel.json` records the same settings. Mirrored lesson audio is fetched into
`apps/web/public/audio/` before build (gitignored) and served statically from the
deployment. The actual Vercel project creation and deploy are tracked in T7 and
require the owner's account.
