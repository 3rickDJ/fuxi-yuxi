# Design system — fuxi-yuxi

Capture of the project's **real** declared design system for task `T1` (spec `S4`) on branch `feat/ui-redesign`.

- Primary source: `apps/web/src/styles/global.css` (642 lines).
- Additional scan requested: `apps/web/src/layouts/BaseLayout.astro`, `apps/web/src/pages/**/*.astro`, `apps/web/src/components/**/*.astro`, `apps/web/src/islands/*.ts` (plus config/assets noted below).
- This is a capture, **not** a proposed starter. Every value below was found in the sources; no token, shadow, easing curve, or animation was invented.
- No `<style>` blocks, CSS modules, Tailwind config, or additional stylesheet exist under `apps/web/src`; `apps/web/src/styles/global.css` is the only style source. Component markup uses class names defined in that file.

Sources read:

- `apps/web/src/styles/global.css`
- `apps/web/src/layouts/BaseLayout.astro`
- `apps/web/src/pages/index.astro`
- `apps/web/src/pages/review/index.astro`
- `apps/web/src/pages/lessons/index.astro`
- `apps/web/src/pages/lessons/[slug].astro`
- `apps/web/src/pages/settings/index.astro`
- `apps/web/src/components/ReviewIsland.astro`
- `apps/web/src/components/ExerciseIsland.astro`
- `apps/web/src/components/LessonBrowse.astro`
- `apps/web/src/components/SettingsIsland.astro`
- `apps/web/src/components/ProgressIsland.astro`
- `apps/web/src/islands/review.ts`
- `apps/web/src/islands/exercises.ts`
- `apps/web/src/islands/lesson-browse.ts`
- `apps/web/src/islands/settings.ts`
- `apps/web/src/islands/progress.ts`
- `apps/web/src/lib/help-settings.ts`
- `apps/web/src/lib/disclosure.ts`
- `apps/web/src/lib/settings-form.ts`
- `apps/web/astro.config.mjs`
- `apps/web/public/favicon.svg`

## Colors

`global.css` declares 7 CSS custom properties for the light theme (`:root`) and redefines the same 7 names for the dark theme under `@media (prefers-color-scheme: dark)` — 14 custom-property declarations total. `color-scheme: light dark;` is declared on `:root`.

### Light theme — `:root`

| Token | Value | Source | Usage |
| --- | --- | --- | --- |
| `--bg` | `#faf7f2` | apps/web/src/styles/global.css | Page background (`html`, `body`), `.token`, `.sentence-selection` |
| `--surface` | `#ffffff` | apps/web/src/styles/global.css | `.card`, `.lesson-link`, `button`, `.summary-item`, `.browse-item`, `.text-input` |
| `--text` | `#1c1917` | apps/web/src/styles/global.css | Base text color (`html`, `body`), buttons, `.text-input` |
| `--muted` | `#57534e` | apps/web/src/styles/global.css | `.muted` secondary text, `.spot-check`, `.exercise-item.done .exercise-prompt` |
| `--accent` | `#b91c1c` | apps/web/src/styles/global.css | Links, focus outline, hover/selected borders, error text, primary button and `.grade-button.good` background |
| `--accent-text` | `#ffffff` | apps/web/src/styles/global.css | Text on `button.primary` and `.grade-button.good` |
| `--border` | `#e7e0d8` | apps/web/src/styles/global.css | Card/control borders, dividers (`.help`, `.browse-help`), sentence-selection dashed border |

### Dark theme — `@media (prefers-color-scheme: dark)`

| Token | Value | Source | Usage |
| --- | --- | --- | --- |
| `--bg` | `#171412` | apps/web/src/styles/global.css | Page background in dark color scheme |
| `--surface` | `#211d1a` | apps/web/src/styles/global.css | Cards and controls in dark color scheme |
| `--text` | `#f5f0e8` | apps/web/src/styles/global.css | Base text in dark color scheme |
| `--muted` | `#c7bdb1` | apps/web/src/styles/global.css | Muted text in dark color scheme |
| `--accent` | `#ef4444` | apps/web/src/styles/global.css | Accent in dark color scheme |
| `--accent-text` | `#1c1917` | apps/web/src/styles/global.css | Text on primary controls in dark color scheme |
| `--border` | `#3a332d` | apps/web/src/styles/global.css | Borders and dividers in dark color scheme |

### Literal colors (declared directly in rules, not custom properties)

| Rule / role | Value | Theme | Source | Usage |
| --- | --- | --- | --- | --- |
| `.exercise-status.correct` | `#15803d` | Light | apps/web/src/styles/global.css | Correct-answer status text |
| `.exercise-status.correct` | `#4ade80` | Dark (`@media (prefers-color-scheme: dark)`) | apps/web/src/styles/global.css | Correct-answer status text |

`var()` reference counts in `global.css`: `--accent` 12, `--border` 12, `--surface` 6, `--bg` 4, `--text` 4, `--muted` 3, `--accent-text` 2.

### Other style declarations outside `global.css`

| File | Declaration | Value | Notes |
| --- | --- | --- | --- |
| apps/web/src/layouts/BaseLayout.astro | `<meta name="theme-color">` | `#b91c1c` | Literal duplicate of light `--accent`; only style value in the layout. |
| apps/web/src/pages/index.astro | inline `style` on lesson-link subtitle `<p>` | `margin: 0.5rem 0 0;` | Only inline `style=` attribute found under `apps/web/src`; not a token. |
| apps/web/src/islands/*.ts | dynamic class names only | n/a | No `style` properties, `<style>` blocks, or color values. Classes used are all defined in `global.css`: `muted`, `prompt`, `hanzi`, `recall-prompt`, `prompt-instruction`, `token-list`, `token`, `token selected`, `audio-button primary`, `audio-button small`, `audio-status`, `audio-unavailable`, `exercise-status`, `correct`, `wrong`, `text-input`, `exercise-input`, `sentence-selection`, `token-bank`, `token-button`, `exercise-section`, `exercise-item card`, `exercise-item-head`, `exercise-prompt`, `checklist-prompt`, `checklist-toggle`, `spot-check`, `help exercise-help`, `done`, `help-hint`, `browse-help`, `error-text`. |
| apps/web/src/components/*.astro, apps/web/src/pages/*.astro | class attributes only | n/a | No `<style>` blocks, no scoped styles, no inline styles except `pages/index.astro` above. |
| apps/web/astro.config.mjs | PWA manifest `theme_color` / `background_color` | `#b91c1c` / `#faf7f2` | Outside `apps/web/src`; literal duplicates of light `--accent` / `--bg`. |
| apps/web/public/favicon.svg | SVG fills (`rect` elements) | `#b91c1c`, `#faf7f2` | Outside `apps/web/src`; literal duplicates of light `--accent` / `--bg`, corner `rx="12"`. |

## Typography

No typography CSS custom properties are declared. The values below are the declared font stack and rule values in `apps/web/src/styles/global.css`.

### Font family and base

| Item | Declared value | Source |
| --- | --- | --- |
| `html` font-family | `'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Source Han Sans SC', 'Microsoft YaHei', system-ui, -apple-system, sans-serif` | apps/web/src/styles/global.css |
| `html` font-size | `100%` | apps/web/src/styles/global.css |
| `html` line-height | `1.6` | apps/web/src/styles/global.css |
| `html` text-size adjustment | `-webkit-text-size-adjust: 100%` | apps/web/src/styles/global.css |
| `button`, `.text-input` | `font: inherit` | apps/web/src/styles/global.css |

### Type roles (25 `font-size` declarations; 16 distinct size values)

| Role / selector | Declared type values | Source |
| --- | --- | --- |
| `h1` | `font-size: 1.6rem; line-height: 1.3; margin: 0 0 0.75rem` (weight inherits browser heading default) | apps/web/src/styles/global.css |
| `h2` | `font-size: 1.2rem; line-height: 1.4; margin: 0 0 0.5rem` | apps/web/src/styles/global.css |
| `p` | `margin: 0 0 0.75rem` | apps/web/src/styles/global.css |
| `.hanzi` | `font-size: clamp(2.75rem, 12vw, 4.5rem); line-height: 1.2; letter-spacing: 0.08em; font-weight: 600; margin: 0.5rem 0 1rem` | apps/web/src/styles/global.css |
| `.prompt.hanzi` | `margin: 0.25rem 0 0.75rem` (overrides `.hanzi` margins) | apps/web/src/styles/global.css |
| `.recall-prompt` | `font-size: clamp(1.4rem, 5vw, 2rem); line-height: 1.35; margin: 0.25rem 0 0.75rem; overflow-wrap: anywhere` | apps/web/src/styles/global.css |
| `.prompt-instruction` | `font-size: 0.95rem` | apps/web/src/styles/global.css |
| `.exercise-prompt` | `font-size: 1.25rem; margin: 0; overflow-wrap: anywhere` | apps/web/src/styles/global.css |
| `.exercise-item-head .exercise-prompt` | `font-size: 1.15rem; margin: 0; flex: 1 1 auto` | apps/web/src/styles/global.css |
| `.card-meta` | `font-size: 0.9rem; margin: 0 0 0.75rem` | apps/web/src/styles/global.css |
| `.summary-item strong` | `font-size: 1.35rem; line-height: 1.2` | apps/web/src/styles/global.css |
| `.token` | `font-size: 1.15rem` | apps/web/src/styles/global.css |
| `.token-button` | `font-size: 1.1rem` | apps/web/src/styles/global.css |
| `.audio-button.small` | `font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.audio-status` | `font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.audio-unavailable` | `font-weight: 600` (accent color) | apps/web/src/styles/global.css |
| `.help-hint` | `font-size: 0.85rem; margin: 0.5rem 0 0` | apps/web/src/styles/global.css |
| `.grade-button` | `font-size: 0.95rem` | apps/web/src/styles/global.css |
| `button.primary`, `.grade-button.good` | `font-weight: 600` | apps/web/src/styles/global.css |
| `.settings-fieldset legend`, `.field-label`, `.error-text` | `font-weight: 600` | apps/web/src/styles/global.css |
| `.field-help`, `.status-line` | `font-size: 0.9rem; margin: 0` | apps/web/src/styles/global.css |
| `.browse-hint` | `font-size: 0.9rem; margin: 0 0 0.75rem` | apps/web/src/styles/global.css |
| `.vocab-hanzi` | `font-size: 1.35rem; font-weight: 600; letter-spacing: 0.04em` | apps/web/src/styles/global.css |
| `.language-point-title` | `font-weight: 600` | apps/web/src/styles/global.css |
| `.exercise-hint` | `font-size: 0.9rem; margin: 0` | apps/web/src/styles/global.css |
| `.exercise-section h3` | `font-size: 1.05rem; line-height: 1.4; margin: 0` | apps/web/src/styles/global.css |
| `.exercise-instruction` | `font-size: 0.9rem; margin: 0` | apps/web/src/styles/global.css |
| `.checklist-toggle` | `font-size: 1rem` | apps/web/src/styles/global.css |
| `.checklist-prompt` | `white-space: pre-wrap` | apps/web/src/styles/global.css |
| `.exercise-item.done .exercise-prompt` | `color: var(--muted); text-decoration: line-through` | apps/web/src/styles/global.css |
| `.spot-check` | `font-size: 0.8rem; white-space: nowrap` | apps/web/src/styles/global.css |
| `.exercise-status` | `font-size: 1.2rem; font-weight: 600; min-height: 1.6rem; margin: 0` | apps/web/src/styles/global.css |
| `.exercise-status.correct` | `color: #15803d` (dark: `#4ade80`) | apps/web/src/styles/global.css |
| `.exercise-status.wrong` | `color: var(--accent)` | apps/web/src/styles/global.css |
| `.lesson-link` | `text-decoration: none; color: inherit` | apps/web/src/styles/global.css |

## Spacing

No spacing CSS custom properties are declared. Spacing uses `rem` values directly. There are **21 distinct nonzero spacing values** used across `margin`, `padding`, and `gap` (resets also use `0`).

### Observed spacing steps

| Step | Examples of use | Source |
| --- | --- | --- |
| `0.1rem` | `.spot-check` vertical padding | apps/web/src/styles/global.css |
| `0.15rem` | `.summary-item` gap | apps/web/src/styles/global.css |
| `0.25rem` | `.prompt.hanzi` / `.recall-prompt` top margin; `legend` bottom margin; `.browse-section h2` bottom margin | apps/web/src/styles/global.css |
| `0.3rem` | `.browse-help p` bottom margin | apps/web/src/styles/global.css |
| `0.35rem` | `.token` / `.audio-button.small` vertical padding; `.grade-button` horizontal padding; `.vocab-item` row gap | apps/web/src/styles/global.css |
| `0.4rem` | `.help p` bottom margin; `.grade-button` gap; `.summary-item` horizontal padding; `.browse-help` top margin/padding; `.sentence-selection` gap | apps/web/src/styles/global.css |
| `0.45rem` | `.sentence-selection` padding; `.token-button` vertical padding; `.spot-check` horizontal padding | apps/web/src/styles/global.css |
| `0.5rem` | `.back-link` vertical padding; `.summary` gap; `.token-list` / `.token-bank` / `.lesson-list-item` / `.browse-actions` gap; `.help-hint` top margin; `.checklist-toggle` gap; `.text-input` vertical padding; inline lesson subtitle top margin | apps/web/src/styles/global.css |
| `0.6rem` | `button` vertical padding; `.summary-item` vertical padding; `.audio-area` gap; `.radio-row` gap; `.grade-button` vertical padding | apps/web/src/styles/global.css |
| `0.65rem` | `.browse-item` vertical padding | apps/web/src/styles/global.css |
| `0.7rem` | `.token` horizontal padding; `.audio-button.small` horizontal padding; `.text-input` horizontal padding; `.browse-item` horizontal padding | apps/web/src/styles/global.css |
| `0.75rem` | `h1` / `p` bottom margin; `.prompt` gap; `.audio-area` margin; `.card-actions` gap; `.settings-form` gap; `.settings-panel` bottom margin; `.exercise-item` gap; `.exercise-section` gap; `.browse-hint` bottom margin; `.lesson-browse` gap | apps/web/src/styles/global.css |
| `0.8rem` | `.browse-item` horizontal padding; `.token-button` horizontal padding | apps/web/src/styles/global.css |
| `0.9rem` | `.help` top padding | apps/web/src/styles/global.css |
| `1rem` | `.lesson-link` top margin; `.help` top margin; `.back-link` bottom margin; `.home-nav` gap; `.card-actions` top margin; `.lesson-list` gap; `.browse-actions` gap; `.vocab-item` column gap; `.exercise-item` padding; `.exercise-island` gap | apps/web/src/styles/global.css (inline `margin: 0.5rem 0 0` in apps/web/src/pages/index.astro uses `0.5rem`) |
| `1.1rem` | `button` horizontal padding | apps/web/src/styles/global.css |
| `1.25rem` | `main` top padding; `.card` padding; `.lesson-link` padding; `.review-card` padding | apps/web/src/styles/global.css |
| `1.5rem` | `.home-nav` bottom margin; `.settings-panel` bottom margin; `.lesson-browse` gap | apps/web/src/styles/global.css |
| `2rem` | `.exercise-island` top margin | apps/web/src/styles/global.css |
| `2.5rem` | `main` top padding at `@media (min-width: 40rem)` | apps/web/src/styles/global.css |
| `3rem` | `main` bottom padding | apps/web/src/styles/global.css |

### Layout, measure, and touch-target dimensions

| Rule / element | Declared value | Source |
| --- | --- | --- |
| `main` | `width: min(100%, 40rem); margin: 0 auto; padding: 1.25rem 1rem 3rem` | apps/web/src/styles/global.css |
| `@media (min-width: 40rem) main` | `padding-top: 2.5rem` | apps/web/src/styles/global.css |
| `body` | `min-height: 100vh; margin: 0` | apps/web/src/styles/global.css |
| `button` | `min-height: 2.75rem; min-width: 2.75rem; padding: 0.6rem 1.1rem` | apps/web/src/styles/global.css |
| `.back-link`, `.home-nav a`, `.review-link`, `.browse-item`, `.checklist-toggle`, `.sentence-selection`, `.token-button`, `.radio-row`, `.text-input` | `min-height: 2.75rem` | apps/web/src/styles/global.css |
| `.audio-button.small` | `min-height: 2.25rem; min-width: 2.25rem` | apps/web/src/styles/global.css |
| `.text-input` | `width: min(100%, 12rem)` | apps/web/src/styles/global.css |
| `.exercise-input` | `width: 100%` | apps/web/src/styles/global.css |
| `.checklist-toggle input` | `width: 1.25rem; height: 1.25rem` | apps/web/src/styles/global.css |
| `.summary` | `grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; margin-bottom: 1rem` | apps/web/src/styles/global.css |
| `.grade-buttons` | `grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem` | apps/web/src/styles/global.css |
| `.grade-buttons` at `@media (max-width: 24rem)` | `grid-template-columns: repeat(2, minmax(0, 1fr))` | apps/web/src/styles/global.css |
| `.exercise-status` | `min-height: 1.6rem` | apps/web/src/styles/global.css |
| `.exercise-item-head .exercise-prompt` | `flex: 1 1 auto` | apps/web/src/styles/global.css |
| `.browse-help` | `flex-basis: 100%` | apps/web/src/styles/global.css |

## Radius

No radius CSS custom properties are declared. There are **4 distinct radius values** across **9 `border-radius` declarations**.

| Radius value | Usage | Source |
| --- | --- | --- |
| `0.5rem` | `.token` chips | apps/web/src/styles/global.css |
| `0.6rem` | `button`, `.summary-item`, `.text-input`, `.browse-item`, `.sentence-selection` | apps/web/src/styles/global.css |
| `0.75rem` | `.card`, `.lesson-link` | apps/web/src/styles/global.css |
| `999px` | `.spot-check` pill | apps/web/src/styles/global.css |

Borders and outlines declared:

| Rule | Declared value | Source |
| --- | --- | --- |
| Card-like surfaces (`.card`, `.lesson-link`, `.summary-item`, `.token`, `button`, `.browse-item`, `.text-input`, `.spot-check`) | `border: 1px solid var(--border)` | apps/web/src/styles/global.css |
| `.help`, `.browse-help` | `border-top: 1px solid var(--border)` | apps/web/src/styles/global.css |
| `.sentence-selection` | `border: 1px dashed var(--border)` | apps/web/src/styles/global.css |
| `.settings-fieldset` | `border: 0` | apps/web/src/styles/global.css |
| Hover / selected / primary / focus-accent borders | `border-color: var(--accent)` (`.lesson-link:hover`, `button:hover`, `.token.selected`, `button.primary`, `.grade-button.good`) | apps/web/src/styles/global.css |
| `:focus-visible` | `outline: 3px solid var(--accent); outline-offset: 2px` | apps/web/src/styles/global.css |
| `[hidden]` | `display: none !important` | apps/web/src/styles/global.css |

## Shadows

**No shadow declarations exist in any scanned source.** There are 0 `box-shadow` and 0 `text-shadow` declarations, and no shadow custom properties in `apps/web/src/styles/global.css` or the component/layout files. Depth and grouping are expressed with `1px` borders (`--border`), `--surface` against `--bg`, and the `:focus-visible` outline. No shadow token is defined, so none is recorded.

| Token | Value | Source |
| --- | --- | --- |
| — none declared — | — | apps/web/src/styles/global.css |

## Motion

**No CSS motion tokens or CSS motion rules exist in the scanned style sources:**

- `transition`: 0 declarations.
- `animation`: 0 declarations.
- `@keyframes`: 0 declarations.
- Easing curves (`ease`, `linear`, `cubic-bezier`): 0 declarations.
- Stagger / delays: 0 declarations.
- `@media (prefers-reduced-motion: reduce)`: 0 declarations in `apps/web/src/styles/global.css` (no CSS motion exists to suppress).

State changes are instant: `[hidden] { display: none !important; }` hides/shows help, and color/border changes have no transition. Any artboard that adds illustrative motion must guard it with `prefers-reduced-motion` per the gentle-design hard rule; the production style source itself contains no motion.

### Behavioral timing from JavaScript (not CSS tokens)

| Behavior | Declared value | Source |
| --- | --- | --- |
| Default hover / touch hold threshold before help reveals | `1500` ms (`hoverThresholdMs`) | apps/web/src/lib/help-settings.ts |
| Allowed hover threshold range | minimum `300` ms, maximum `10000` ms | apps/web/src/lib/help-settings.ts |
| Settings number input step | `100` ms | apps/web/src/components/SettingsIsland.astro |
| Help reveal timing | after pointer-enter / touch-start hold reaches `hoverThresholdMs` (`tick` event); `0` threshold reveals immediately | apps/web/src/lib/disclosure.ts |
| Immediate reveal | keyboard hold of `?` (`key-down`) reveals help immediately; `key-up` hides it | apps/web/src/lib/disclosure.ts, apps/web/src/islands/review.ts, apps/web/src/islands/exercises.ts, apps/web/src/islands/lesson-browse.ts |
| Help hide | pointer-leave / touch-end hides revealed help; leaving while pending cancels the timer | apps/web/src/lib/disclosure.ts |
| Skip / grade gate | `skip` marks skipped without revealing help; grading is allowed only after `revealedOnce` or `skipped` | apps/web/src/lib/disclosure.ts |

## Component rules

All component rules below are declared in `apps/web/src/styles/global.css` unless another source is named.

### Base and reset

| Rule | Declared CSS | Source |
| --- | --- | --- |
| Box sizing | `*, *::before, *::after { box-sizing: border-box }` | apps/web/src/styles/global.css |
| `html` | `background: var(--bg); color: var(--text); font-family: ...; font-size: 100%; line-height: 1.6; -webkit-text-size-adjust: 100%` | apps/web/src/styles/global.css |
| `body` | `margin: 0; min-height: 100vh; background: var(--bg); color: var(--text)` | apps/web/src/styles/global.css |
| `a` | `color: var(--accent)` | apps/web/src/styles/global.css |
| `:focus-visible` | `outline: 3px solid var(--accent); outline-offset: 2px` | apps/web/src/styles/global.css |
| `[hidden]` | `display: none !important` | apps/web/src/styles/global.css |
| `.muted` | `color: var(--muted)` | apps/web/src/styles/global.css |
| `main` | `width: min(100%, 40rem); margin: 0 auto; padding: 1.25rem 1rem 3rem`; `padding-top: 2.5rem` at `min-width: 40rem` | apps/web/src/styles/global.css |

### Cards, links, and navigation

| Component / selector | Declared CSS | Source |
| --- | --- | --- |
| `.card` | `display: block; padding: 1.25rem; border: 1px solid var(--border); border-radius: 0.75rem; background: var(--surface)` | apps/web/src/styles/global.css |
| `.review-card` | `padding: 1.25rem` (combined with `.card`) | apps/web/src/styles/global.css |
| `.lesson-link` | `display: block; margin-top: 1rem; padding: 1.25rem; border: 1px solid var(--border); border-radius: 0.75rem; background: var(--surface); color: inherit; text-decoration: none` | apps/web/src/styles/global.css |
| `.lesson-link:hover` | `border-color: var(--accent)` | apps/web/src/styles/global.css |
| `.lesson-list` | `list-style: none; margin: 1rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 1rem` | apps/web/src/styles/global.css |
| `.lesson-list-item` | `display: flex; flex-direction: column; gap: 0.5rem`; nested `.lesson-link` has `margin-top: 0` | apps/web/src/styles/global.css |
| `.review-link` | `align-self: flex-start; min-height: 2.75rem; display: inline-flex; align-items: center` | apps/web/src/styles/global.css |
| `.back-link` | `display: inline-block; margin-bottom: 1rem; min-height: 2.75rem; padding: 0.5rem 0` | apps/web/src/styles/global.css |
| `.home-nav` | `display: flex; flex-wrap: wrap; gap: 1rem; margin: 0 0 1.5rem` | apps/web/src/styles/global.css |
| `.home-nav a` | `min-height: 2.75rem; display: inline-flex; align-items: center` | apps/web/src/styles/global.css |
| `.browse-actions` | `display: flex; flex-direction: column; gap: 0.5rem`; nested `.lesson-link { margin-top: 0 }`; nested `.back-link { margin-bottom: 0 }` | apps/web/src/styles/global.css |
| Inline subtitle in `pages/index.astro` | `style="margin: 0.5rem 0 0;"` on the `开始复习 →` paragraph | apps/web/src/pages/index.astro |

### Buttons and states

| State / selector | Declared CSS | Source |
| --- | --- | --- |
| Base `button` | `min-height: 2.75rem; min-width: 2.75rem; padding: 0.6rem 1.1rem; border: 1px solid var(--border); border-radius: 0.6rem; background: var(--surface); color: var(--text); font: inherit; cursor: pointer` | apps/web/src/styles/global.css |
| Hover | `button:hover { border-color: var(--accent) }` | apps/web/src/styles/global.css |
| Primary | `button.primary { border-color: var(--accent); background: var(--accent); color: var(--accent-text); font-weight: 600 }` | apps/web/src/styles/global.css |
| Primary hover | Inherits `button:hover { border-color: var(--accent) }` (border already accent; no separate primary hover rule) | apps/web/src/styles/global.css |
| Disabled | `button:disabled { cursor: not-allowed; opacity: 0.45 }` | apps/web/src/styles/global.css |
| Disabled hover | `button:disabled:hover { border-color: var(--border) }` | apps/web/src/styles/global.css |
| Focus | Global `:focus-visible` outline (3px solid accent, offset 2px) | apps/web/src/styles/global.css |
| `.button-row` | `display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 1rem 0 0.75rem` | apps/web/src/styles/global.css |
| `.exercise-item > button.primary` | `align-self: flex-start` | apps/web/src/styles/global.css |

### Review card, summary, and grading

| Component / selector | Declared CSS | Source |
| --- | --- | --- |
| `.summary` | `display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; margin-bottom: 1rem` | apps/web/src/styles/global.css |
| `.summary-item` | `display: flex; flex-direction: column; align-items: center; gap: 0.15rem; padding: 0.6rem 0.4rem; border: 1px solid var(--border); border-radius: 0.6rem; background: var(--surface)` | apps/web/src/styles/global.css |
| `.summary-item strong` | `font-size: 1.35rem; line-height: 1.2` | apps/web/src/styles/global.css |
| `.prompt` | `display: flex; flex-direction: column; gap: 0.75rem` | apps/web/src/styles/global.css |
| `.prompt.hanzi` | `margin: 0.25rem 0 0.75rem` | apps/web/src/styles/global.css |
| `.card-meta` | `margin: 0 0 0.75rem; font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.recall-prompt` | `font-size: clamp(1.4rem, 5vw, 2rem); line-height: 1.35; margin: 0.25rem 0 0.75rem; overflow-wrap: anywhere` | apps/web/src/styles/global.css |
| `.prompt-instruction` | `font-size: 0.95rem` | apps/web/src/styles/global.css |
| `.exercise-prompt` | `margin: 0; font-size: 1.25rem; overflow-wrap: anywhere` | apps/web/src/styles/global.css |
| `.help-hint` | `margin: 0.5rem 0 0; font-size: 0.85rem` | apps/web/src/styles/global.css |
| `.card-actions` | `display: flex; flex-direction: column; gap: 0.75rem; margin-top: 1rem` | apps/web/src/styles/global.css |
| `.skip-button` | `align-self: flex-start` | apps/web/src/styles/global.css |
| `.grade-buttons` | `display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem`; at `max-width: 24rem` → `repeat(2, minmax(0, 1fr))` | apps/web/src/styles/global.css |
| `.grade-button` | `padding: 0.6rem 0.35rem; font-size: 0.95rem` | apps/web/src/styles/global.css |
| `.grade-button.good` | `border-color: var(--accent); background: var(--accent); color: var(--accent-text); font-weight: 600` | apps/web/src/styles/global.css |
| Review shell (`ReviewIsland.astro`, `review.ts`) | Initial grade buttons are `disabled` until help is revealed or skipped; skip text changes to `已跳过` after skip; session-done card uses `.card` with `h2` and `.muted` | apps/web/src/components/ReviewIsland.astro, apps/web/src/islands/review.ts |

### Progressive disclosure help

| Component / selector | Declared CSS | Source |
| --- | --- | --- |
| `.help` | `margin-top: 1rem; padding-top: 0.9rem; border-top: 1px solid var(--border)` | apps/web/src/styles/global.css |
| `.help p` | `margin: 0 0 0.4rem` | apps/web/src/styles/global.css |
| `.exercise-help p:last-child` | `margin-bottom: 0` | apps/web/src/styles/global.css |
| `.browse-help` | `flex-basis: 100%; margin-top: 0.4rem; padding-top: 0.4rem; border-top: 1px solid var(--border)` | apps/web/src/styles/global.css |
| `.browse-help p` | `margin: 0 0 0.3rem`; `:last-child { margin-bottom: 0 }` | apps/web/src/styles/global.css |
| Hidden state | `[hidden] { display: none !important }`; help panels start with `hidden` and reveal after hold threshold or `?` key | apps/web/src/styles/global.css, apps/web/src/components/ReviewIsland.astro, apps/web/src/components/LessonBrowse.astro |

### Audio controls

| Component / selector | Declared CSS | Source |
| --- | --- | --- |
| `.audio-area` | `display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin: 0.5rem 0 0.75rem` | apps/web/src/styles/global.css |
| `.audio-button.small` | `min-height: 2.25rem; min-width: 2.25rem; padding: 0.35rem 0.7rem; font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.audio-status` | `font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.audio-unavailable` | `color: var(--accent); font-weight: 600` | apps/web/src/styles/global.css |
| Audio markup (`review.ts`) | `vocab-audio` uses `audio-button primary` with label `▶ 播放音频`; other cards use `audio-button small` with label `▶ 播放`; failure sets status `音频不可用` and disables the button | apps/web/src/islands/review.ts |

### Chips and sentence-building

| Component / selector | Declared CSS | Source |
| --- | --- | --- |
| `.token-list` | `display: flex; flex-wrap: wrap; gap: 0.5rem` | apps/web/src/styles/global.css |
| `.token` | `padding: 0.35rem 0.7rem; border: 1px solid var(--border); border-radius: 0.5rem; background: var(--bg); font-size: 1.15rem` | apps/web/src/styles/global.css |
| `.token.selected` | `border-color: var(--accent)` | apps/web/src/styles/global.css |
| `.sentence-selection` | `display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; min-height: 2.75rem; padding: 0.45rem; border: 1px dashed var(--border); border-radius: 0.6rem; background: var(--bg)` | apps/web/src/styles/global.css |
| `.token-bank` | `display: flex; flex-wrap: wrap; gap: 0.5rem` | apps/web/src/styles/global.css |
| `.token-button` | `min-height: 2.75rem; padding: 0.45rem 0.8rem; font-size: 1.1rem` (also gets base `button` styles) | apps/web/src/styles/global.css |
| `.exercise-controls` | `margin: 0` | apps/web/src/styles/global.css |
| `.exercise-input` | `width: 100%` | apps/web/src/styles/global.css |

### Exercise sections

| Component / selector | Declared CSS | Source |
| --- | --- | --- |
| `.exercise-island` | `display: flex; flex-direction: column; gap: 1rem; margin-top: 2rem` | apps/web/src/styles/global.css |
| `.exercise-hint` | `margin: 0; font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.exercise-section` | `display: flex; flex-direction: column; gap: 0.75rem` | apps/web/src/styles/global.css |
| `.exercise-section h3` | `font-size: 1.05rem; line-height: 1.4; margin: 0` | apps/web/src/styles/global.css |
| `.exercise-instruction` | `margin: 0; font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.exercise-item` | `display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem` (used together with `.card`) | apps/web/src/styles/global.css |
| `.exercise-item-head` | `display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem` | apps/web/src/styles/global.css |
| `.exercise-item-head .exercise-prompt` | `margin: 0; font-size: 1.15rem; flex: 1 1 auto` | apps/web/src/styles/global.css |
| `.checklist-prompt` | `white-space: pre-wrap` | apps/web/src/styles/global.css |
| `.checklist-toggle` | `display: inline-flex; align-items: center; align-self: flex-start; gap: 0.5rem; min-height: 2.75rem; font-size: 1rem; cursor: pointer` | apps/web/src/styles/global.css |
| `.checklist-toggle input` | `width: 1.25rem; height: 1.25rem` | apps/web/src/styles/global.css |
| `.exercise-item.done .exercise-prompt` | `color: var(--muted); text-decoration: line-through` | apps/web/src/styles/global.css |
| `.spot-check` | `padding: 0.1rem 0.45rem; border: 1px solid var(--border); border-radius: 999px; color: var(--muted); font-size: 0.8rem; white-space: nowrap` | apps/web/src/styles/global.css |
| `.exercise-status` | `margin: 0; min-height: 1.6rem; font-size: 1.2rem; font-weight: 600` | apps/web/src/styles/global.css |
| `.exercise-status.correct` | `color: #15803d`; dark `color: #4ade80` | apps/web/src/styles/global.css |
| `.exercise-status.wrong` | `color: var(--accent)` | apps/web/src/styles/global.css |
| Checklist done toggle (`exercises.ts`) | Toggles `.done` on `.exercise-item`; status text is `对` / `错` with `.correct` / `.wrong` | apps/web/src/islands/exercises.ts |

### Forms, settings, and progress

| Component / selector | Declared CSS | Source |
| --- | --- | --- |
| `.settings-panel` | `margin-bottom: 1.5rem` (used together with `.card`) | apps/web/src/styles/global.css |
| `.settings-form` | `display: flex; flex-direction: column; gap: 0.75rem` | apps/web/src/styles/global.css |
| `.settings-fieldset` | `margin: 0; padding: 0; border: 0; display: flex; flex-direction: column; gap: 0.5rem` | apps/web/src/styles/global.css |
| `.settings-fieldset legend` | `padding: 0; margin-bottom: 0.25rem; font-weight: 600` | apps/web/src/styles/global.css |
| `.radio-row` | `display: flex; align-items: center; gap: 0.6rem; min-height: 2.75rem` | apps/web/src/styles/global.css |
| `.field-label` | `font-weight: 600` | apps/web/src/styles/global.css |
| `.text-input` | `min-height: 2.75rem; width: min(100%, 12rem); padding: 0.5rem 0.7rem; border: 1px solid var(--border); border-radius: 0.6rem; background: var(--surface); color: var(--text); font: inherit` | apps/web/src/styles/global.css |
| `.field-help`, `.status-line` | `margin: 0; font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.status-line:empty` | `display: none` | apps/web/src/styles/global.css |
| `.error-text` | `color: var(--accent); font-weight: 600` | apps/web/src/styles/global.css |
| `.button-row` | `display: flex; flex-wrap: wrap; gap: 0.75rem; margin: 1rem 0 0.75rem` | apps/web/src/styles/global.css |
| Form failure markup (`settings.ts`, `settings-form.ts`) | Sets `.error-text` on status; inputs marked `aria-invalid="true"` for invalid threshold; messages `帮助语言无效`, `请输入整数毫秒`, `悬停时间需在 300 到 10000 毫秒之间` | apps/web/src/islands/settings.ts, apps/web/src/lib/settings-form.ts |
| Progress actions (`ProgressIsland.astro`) | `.card.settings-panel` with `.button-row` (`导出进度` primary, `导入进度` default) and `.status-line`; failures use `.error-text` | apps/web/src/components/ProgressIsland.astro, apps/web/src/islands/progress.ts |

### Lesson browsing

| Component / selector | Declared CSS | Source |
| --- | --- | --- |
| `.lesson-browse` | `display: flex; flex-direction: column; gap: 1.5rem` | apps/web/src/styles/global.css |
| `.browse-section h2` | `margin-bottom: 0.25rem` | apps/web/src/styles/global.css |
| `.browse-hint` | `margin: 0 0 0.75rem; font-size: 0.9rem` | apps/web/src/styles/global.css |
| `.vocab-list`, `.language-point-list` | `list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.5rem` | apps/web/src/styles/global.css |
| `.browse-item` | `padding: 0.65rem 0.8rem; border: 1px solid var(--border); border-radius: 0.6rem; background: var(--surface); min-height: 2.75rem` | apps/web/src/styles/global.css |
| `.vocab-item` | `display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.35rem 1rem` | apps/web/src/styles/global.css |
| `.vocab-hanzi` | `font-size: 1.35rem; font-weight: 600; letter-spacing: 0.04em` | apps/web/src/styles/global.css |
| `.language-point-title` | `font-weight: 600` | apps/web/src/styles/global.css |
| `.browse-help` | `flex-basis: 100%; margin-top: 0.4rem; padding-top: 0.4rem; border-top: 1px solid var(--border)` | apps/web/src/styles/global.css |

### Responsive behavior

| Breakpoint / query | Effect | Source |
| --- | --- | --- |
| `prefers-color-scheme: dark` | Replaces the 7 color custom properties (and `.exercise-status.correct` color) | apps/web/src/styles/global.css |
| `min-width: 40rem` | `main { padding-top: 2.5rem }` | apps/web/src/styles/global.css |
| `max-width: 24rem` | `.grade-buttons { grid-template-columns: repeat(2, minmax(0, 1fr)) }` | apps/web/src/styles/global.css |

No other media queries, container queries, or print styles exist in the scanned sources.
