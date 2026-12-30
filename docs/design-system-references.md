# Design-system visual references — fuxi-yuxi redesign

Date: 2026-12-30 · Baseline: `design/system.md` Colors (:35), Typography (:83), Shadows (:210), Motion (:218); tokens confirmed in `design/system.html` (:10, :14); prior screen research `docs/design-references.md`.

## A — CJK typography & pinyin pairing

1. **Noto Serif SC** — https://fonts.google.com/noto/specimen/Noto+Serif+SC — 8 weights, SIL OFL, full Simplified Chinese specimen (16–48px). **Take:** credible free Song/Ming for display hanzi and artboards.
2. **Source Han Serif SC / 思源宋体** — https://fonts.adobe.com/fonts/source-han-serif-simplified-chinese-subset — 7 weights, ~31k simplified glyphs, OFL; dual of Source Han Sans. **Take:** artboard/book-grade hanzi serif; subset before shipping.
3. **Source Han Sans CN / 思源黑体** — https://fonts.adobe.com/fonts/source-han-sans-simplified-chinese (GitHub https://github.com/adobe-fonts/source-han-sans) — 7 weights, OFL. **Take:** pinyin/UI sans; already named in the existing stack.
4. **LXGW WenKai / 霞鹜文楷** — https://github.com/lxgw/LxgwWenKai/releases — OFL, humanist kai (Klee-derived). **Take:** warm one-off annotation/quote accent; repo is ~1.96 GB so subset/woff2 only, never default.
5. **W3C clreq + Ruby Annotation** — https://www.w3.org/TR/clreq/ and https://www.w3.org/TR/ruby/ — **Take:** spec for interlinear ruby, punctuation/line-breaking, annotation placement; use real `<ruby>`/`<rt>` rather than manual absolute pinyin.
6. **Pairing note (recommendation):** serif hanzi at display/reading sizes; pinyin + UI always in the sans stack; ruby ~0.4–0.5em of reading hanzi, capped ~1.1–1.25rem under 4.5rem display hanzi; tone marks always, per-syllable alignment; display line-height 1.2, body 1.6, always-on pinyin 1.9–2.0.
7. **Du Chinese "拼" model** — https://duchinese.net/blog/2021/04/14/welcome-to-du-chinese/ — **Take:** pinyin/bopomofo/tone-marks on-off as an explicit learner control; avoid always-on pinyin.
8. **Pleco tone-colour tradition** — https://www.pleco.com/ — **Take:** hanzi-first density, but reject four-tone colours here (palette allows only 7+7+2); use marks/ruby instead.

## B — Paper + ink editorial & rubrication

9. **读库 / Duku** — https://www.topys.cn/article/28251 — **Take:** "book-like" restraint: stable cover language, paper/typographic contrast, no fashion decoration; identity comes from material and type.
10. **新华字典 第12版 双色本** — https://www.cp.com.cn/book/2d2e8f0f-7.html ; 图集 https://www.cp.com.cn/zhuanti04/shidu_Copy8405.html — **Take:** big head character + pinyin + numbered senses; one functional accent (blue there) used only for lookup cues; adapt that single colour role to vermilion.
11. **识典古籍** — https://pkudh.org/project/shidianguji/ and https://www.shidianguji.com/ — **Take:** warm rice-paper field, red seal imprint, original-page ↔ digital-text compare, 经史子集 book architecture; proof paper/ink scales to a Chinese-first product.
12. **西窗烛** — https://sspai.com/post/47497 and https://www.xichuangzhu.com/ — **Take:** white paper reader with Songti serif, red only for active/annotation, full-bleed vermilion brand field; whitespace-first poem layout (App Store screenshots: https://apps.apple.com/cn/app/id912139104).
13. **每日故宫** — https://apps.apple.com/cn/app/%E6%AF%8F%E6%97%A5%E6%95%85%E5%AE%AB/id943324650 — **Take:** giant serif numeral over seasonal artefact on warm cream; borrow numeral-as-editorial-display, not its pink/gold palette.
14. **朱批奏折** — https://www.dpm.org.cn/show/246075.html and https://qingarchives.npm.edu.tw/ — **Take:** vermilion as a responding hand—verdicts/corrections over black text ("知道了"); never a decorative fill.
15. **Rubrication** — https://en.wikipedia.org/wiki/Rubrication — **Take:** red rubricator hand marks headings/initials/annotations; red always carries meaning.
16. **Seals in the Sinosphere + Vermilion** — https://en.wikipedia.org/wiki/Seal_(East_Asia) and https://en.wikipedia.org/wiki/Vermilion — **Take:** seal = carved signature/ownership, square; 朱文 (red glyph/keyline) or 白文 (paper glyph on red); `#b91c1c`/`#ef4444` read as 朱砂/印泥.

## C — Mandarin product identities

17. **Pleco** — https://www.pleco.com/ ; https://www.pleco.com/manual/android/flash/ — **Verdict:** function-first, dense, credible but unstyled; take information hierarchy + reveal-before-grade + hanzi-first card, not the skin.
18. **Du Chinese** — https://www.duchinese.net/ ; reading flow https://duchinese.net/blog/2021/04/14/welcome-to-du-chinese/ — **Verdict:** tasteful reading surface (warm cream, ruby, staged reveal); reject mint/teal rounded action tiles and pie-chart dashboard as app-template.
19. **HelloChinese** — https://www.hellochinese.cc/ — **Verdict:** generic gamified—lime gradient, stock photo, cartoon badge, word chips; avoid.
20. **The Chairman's Bao** — https://www.thechairmansbao.com/ ; screenshots https://www.thechairmansbao.com/blog/the-chairmans-bao-new-website/ — **Verdict:** website tasteful editorial (bilingual headline, real photos, rule tabs, dictionary margin); app generic (amber, rounded cards, pastel category tiles); take the website.
21. **Todaii Chinese** — https://super.todaiinews.com/en/chinese ; https://apps.apple.com/us/app/todaii-easy-chinese/id1548888242 — **Verdict:** useful pinyin-above-hanzi news + HSK/TOCFL underlines; visuals noisy/generic (peach field, floating circular toggles); take reading features only.
22. **Ninchanese** — https://ninchanese.com/ — **Verdict:** "fun" gamified branding; no editorial reference quality in scan.
23. **ChinesePod** — https://www.chinesepod.com/ — **Verdict:** dated black/white all-caps promo and podcast-era UI; no visual lesson.
24. **Lingopie** — https://lingopie.com/ — **Verdict:** generic streaming UI—dark cards, coral gradient, flag emojis; avoid.
25. **Migaku** — https://migaku.com/ ; system case study https://brandonoxendine.com/projects/migaku — **Verdict:** best design-system write-up: ink-derived greys, three-step accents, gradient reserved for boundaries, word-status underlines; take chroma/status discipline, not mascot/marketing gradient.
26. **HanziSRS** — https://github.com/patarapolw/HanziSRS — **Verdict:** open-source WaniKani-style clone; no consumer visual identity; skip.
27. **Chinese-first extras** — 微信读书 https://weread.qq.com/ (quiet reading chrome) ; 不背单词 https://apps.apple.com/cn/app/id698570469 (large-word focus + real context, but orange gradient/glassmorphism = avoid). **Take:** paper reader and single-word focus, not glass.

## D — Composition patterns for editorial study cards/dashboards

28. **TCB lesson page** — https://www.thechairmansbao.com/blog/the-chairmans-bao-new-website/ — **Take:** study sheet as editorial page: bilingual two-line headline, 1px rule tabs, typographic control strip, dictionary as margin note.
29. **Du Chinese reading screen** — https://duchinese.net/blog/2021/04/14/welcome-to-du-chinese/ — **Take:** pinyin ruby, translation box at top, staged reveal; page not tile.
30. **西窗烛 poem/reading screen** — https://sspai.com/post/47497 — **Take:** huge whitespace, serif poem, one vertical/centred moment, red only for active/annotation; seal as quiet corner mark.
31. **识典古籍 reader** — https://pkudh.org/project/shidianguji/ — **Take:** original scan beside modern text, column rules, marginal provenance notes, warm paper.
32. **Migaku case study** — https://brandonoxendine.com/projects/migaku — **Take:** status underlines and ink-tinted neutrals for dashboards without adding hues.
33. **Dictionary entry rhythm** — https://www.cp.com.cn/book/2d2e8f0f-7.html — **Take:** large head character, pinyin line, numbered senses, tabular counts; compact rhythm instead of metric cards.
34. **Typographic craft** — https://practicaltypography.com/rules-and-borders.html ; https://practicaltypography.com/color.html ; https://developer.mozilla.org/en-US/docs/Web/CSS/font-variant-numeric — **Take:** rules sparingly, ink/black first with one accent, `font-variant-numeric: tabular-nums` for counts/intervals.

## E — Anti-AI-slop write-ups (2025–2026)

35. **Claude Cookbook, "Prompting for frontend aesthetics"** — https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics — **Take:** models default to Inter, purple gradients, centred hero, three icon boxes; countermeasures = name each dimension, give cultural references, explicitly forbid defaults.
36. **Fast Company, Jarrett Fuller, "AI isn't design's biggest problem"** — https://www.fastcompany.com/91382025/ai-isnt-designs-biggest-problem — **Take:** AI averages existing defaults; design was already standardized by default tools/patterns; break the defaults, don't re-skin them (fetcher returned 403; search-index text observed).
37. **Wikipedia, "AI slop"** — https://en.wikipedia.org/wiki/AI_slop — **Take:** test for "superficial competence, asymmetric effort, mass producibility"; polish without engagement is the failure mode.
38. **prg.sh, "Why Your AI Keeps Building the Same Purple Gradient Website"** — https://prg.sh/ramblings/Why-Your-AI-Keeps-Building-the-Same-Purple-Gradient-Website — **Take:** hallmarks (Inter, indigo, centred hero, three icon boxes, timid palette, uniform rounding/shadows) and missing hierarchy, type pairings, whitespace, personality; taste is human-supplied.
39. **Monet, "AI Design Pitfalls: … Avoid 'AI Slop'"** — https://www.monet.design/blog/posts/ai-design-pro-strategies-avoid-slop — **Take:** write a page contract from purpose/real content first; remove default card containers; decoration cannot create identity; design real states.
40. **The Age of Average** — https://www.alexmurrell.co.uk/articles/the-age-of-average — **Take:** homogenization predates AI; distinctiveness needs deliberate local/cultural references.

## F — RECOMMENDATION: fuxi-yuxi identity kit (existing tokens only)

41. **Token contract:** no new colours beyond 7 light + 7 dark + correct/wrong status. Treat `#b91c1c`/`#ef4444` as 朱砂/印泥 used only as rubrication; dark uses `#171412`/`#211d1a`, never pure black or added tints.
42. **Font stacks (recommended addition):** keep existing sans for UI/pinyin; add serif stack only for display/reading hanzi: `'Songti SC','STSong','Noto Serif CJK SC','Source Han Serif SC','Source Han Serif CN','Noto Serif SC','SimSun',serif`. Defensible: Songti on Apple, Noto Serif CJK on Android/Linux, SimSun on Windows, OFL Source Han/Noto for artboards; no webfont payload; small/UI hanzi stays sans. Artboard-only option: LXGW WenKai for one quote/seal.
43. **Type scale:** collapse 16 sizes to ~8 stops at 1.25 ratio: 0.8/0.9 meta · 1.0 body · 1.25 card title · 1.6 section · 2.0 page title · 2.75–4.5 display hanzi (existing clamp). Body 1.6; display 1.2; large hanzi serif weight 400–500, not fake-bold.
44. **Pinyin:** ruby above hanzi, 0.4–0.5em of reading size, capped ~1.1–1.25rem on 4.5rem display; default tone marks, offer "只标声调"; extra leading when pinyin on; pinyin never serif; no four-tone colours.
45. **Seal:** one square 1:1 seal per screen max (44–56px), accent fill + paper/accent-text glyph (白文) or accent keyline + glyph (朱文), single/double hanzi (复 / 已复 / 课). Only at session summary, lesson completion or verified state, with a text label; no rotation, grunge or random placement.
46. **Rubrication:** accent only for links, focus outline, one primary action, wrong/correction, active-tab underline, corrected stroke, and the one urgent due count. Never decorative headings, card fills or bars.
47. **Rules/no-shadow:** 0 shadows, 0 gradients, 0 glass; 1px `--border` hairlines; section headers get a 1px top rule, optional 3px double rule for dictionary-like headers; prefer radius 0.5rem on paper panels, 0.6 controls, 999px only `.spot-check`; drop 0.75 card radius in artboards.
48. **Motion:** keep the existing 0-transition posture—state changes via ink/rule/border. If motion is ever added, ≤120ms opacity + `prefers-reduced-motion`; default remains none.
49. **Editorial grid:** on ≥64rem use asymmetric 12-col (8 main + 3 margin note + 1 gap), not a centred hero; notes 0.9rem muted, 1px left rule, collapse to footnotes on mobile. Study card = left-aligned big hanzi on ruled field, pinyin above, meta top rule with tabular counts, grade bar as four ruled columns (not pills).
50. **Dashboard as ledger:** ruled rows for fronts with tabular counts, one accent marker on the single urgent item; no emoji/icons; text labels (复习/预习/课) and seal stamps only.
51. **Numerals:** `font-variant-numeric: tabular-nums` for counts, intervals, timers; align in ruled rows; avoid KPI-card tiles.
52. **Artboard checklist:** no purple/indigo, centred SaaS hero, gradient mesh/blobs, glass, three-icon row, emoji, stock photos or drop shadows; show real lesson content (hanzi + pinyin + gloss); one accent moment per view; at least one marginal annotation.
53. **If webfont ever added:** subset Source Han Serif SC / Noto Serif SC to actual lesson + UI glyphs, self-host, `font-display: swap`; otherwise use the system serif stack. Avoid shipping full CJK fonts.

## Uncertainty

- Fast Company returned 403 to the fetcher (title/author/date/text observed via search index).
- NPM's 朱批 page failed direct fetch, so dpm.org.cn + qingarchives.npm.edu.tw are the accessible evidence.
- Noto Serif SC's Google page is JS-rendered (specimen confirmed via search index; Adobe/GitHub specimens fetched directly).
- Visual verdicts for apps are from currently served App Store/site screenshots; some sites (Todaii, 识典古籍) are JS-rendered, so their web UI beyond screenshots was not inspected.
- Seal glyphs should be simple system-serif or inline SVG—system fonts do not supply seal script.
