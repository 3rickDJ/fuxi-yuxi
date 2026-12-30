# Visual design references — fuxi-yuxi redesign

- **Date:** 2026-12-30
- **Task:** T6 (S1, S3) — 13 real screens grouped by the three design directions, with URLs, what the screen looks like, what to steal, what to avoid.

---

## Direction 1 — Cuatro Frentes (multi-front dashboard + mixed 15-min session)

### 1. Duolingo — Practice Hub → Mistakes list → mistake review

- **Name:** Duolingo — Practice Hub → Mistakes list → mistake review
- **Source URL:** [revyl.com/atlas/duolingo/flows/drill-past-mistakes](https://revyl.com/atlas/duolingo/flows/drill-past-mistakes/) (4 annotated real screens); also [marvlous.com/ios/duolingo](https://www.marvlous.com/ios/duolingo)
- **Visual / structure:** hub rows are stacked cards, each with count badge ("Mistakes 30+") + "START +20 XP" pill at row end; header card for the featured drill; mistakes review screen is a scrollable item list, not a chart.
- **What to steal:** counts as affordances (a front with 12 due items is a button, not a statistic); one primary CTA per row at the right thumb edge; keep the four fronts as four equal-weight rows above the fold.
- **What to avoid:** XP/streak gamification chrome competing with the study choice; rows that all look equally urgent.

### 2. LingoDeer — Chinese course tree + Learning Tips ("Help" before the drill)

- **Name:** LingoDeer — Chinese course tree + Learning Tips ("Help" before the drill)
- **Source URL:** [lingodeer.com/language/chinese/beginner-1](https://www.lingodeer.com/language/chinese/beginner-1), [lingodeer.com/language/chinese](https://www.lingodeer.com/language/chinese)
- **Visual / structure:** vertical unit ladder with per-lesson completion counts ("0/5"), TEST OUT nodes, and a separate Tips screen whose grammar examples are set as pinyin / hanzi / English triple rows; pinyin can be hidden.
- **What to steal:** the ladder as a progress-honest map (0/5 not "80%"); tips as a distinct pre-lesson sheet the learner chooses to open; three-strand example typography (pinyin line, hanzi line, gloss line).
- **What to avoid:** hiding tips behind a paid "Tips" wall; a linear path that makes the learner feel behind for skipping.

### 3. Migaku — home/dashboard + design-system case study (real app screens in write-up)

- **Name:** Migaku — home/dashboard + design-system case study (real app screens in write-up)
- **Source URL:** [brandonoxendine.com/projects/migaku](https://brandonoxendine.com/projects/migaku/)
- **Visual / structure:** home is a progress gauge plus streak and known-word tiles; study screen is deliberately plain white with the brand gradient reserved for session start/end; six accents in three steps each; "squiggle" progress bar; gray derived from navy ink, not black.
- **What to steal:** chroma discipline — calm study surface, colour only for status/session boundaries; word-status underlines (unknown/learning/known) as a reusable four-front status legend; ink-tinted grays for warm white.
- **What to avoid:** mascots/gradient inside the active drill; brand-heavy dashboard tiles that compete with the "next action".

## Direction 2 — Estudio de voz sin nota (shadow → record → A/B → self-grade)

### 4. Glossika — Train > Shadowing record + result screen (help article with embedded video demo)

- **Name:** Glossika — Train > Shadowing record + result screen (help article with embedded video demo)
- **Source URL:** [help.glossika.com/en/articles/18347773-how-do-i-practice-shadowing-in-train](https://help.glossika.com/en/articles/18347773-how-do-i-practice-shadowing-in-train)
- **Visual / structure:** during recording a playhead line sweeps the native graph and words light up one by one; result colours words white = good, orange = close, red = more practice; intro/retry controls sit at screen edges, result is a sentence with coloured words.
- **What to steal:** word-level "how close" colour states over a moving playhead; explicit retry ("Record") after result; "Play Native, then Yours" as a two-tap A/B.
- **What to avoid:** judging articulation (they only check rhythm/melody) — label what the colour means; colouring words red without telling the learner what to change.

### 5. Glossika — Dictation with blurred target + "take a peek"

- **Name:** Glossika — Dictation with blurred target + "take a peek"
- **Source URL:** [help.glossika.com/en/articles/3256659-dictation-what-is-dictation-practice-what-does-take-a-peek-mean-legacy-app](https://help.glossika.com/en/articles/3256659-dictation-what-is-dictation-practice-what-does-take-a-peek-mean-legacy-app)
- **Visual / structure:** target sentence rendered blurred until an explicit "take a peek" unblurs it; audio replay available before peek; typing field is the only active control.
- **What to steal:** blur as a "hint cost" state for listening-first prompts — progressive disclosure without a modal; a single honest hint affordance.
- **What to avoid:** hiding the peek/replay control so learners guess blindly; blur that still leaks word lengths when tone is the skill.

### 6. Miraa — Echo Method player (Listen/Understand/Imitate/Compare) + "Delayed Reveal" subtitles

- **Name:** Miraa — Echo Method player (Listen/Understand/Imitate/Compare) + "Delayed Reveal" subtitles
- **Source URL:** [miraa.app](https://miraa.app/), [apps.apple.com/us/app/miraa-ai-transcribe-shadow/id6462883096](https://apps.apple.com/us/app/miraa-ai-transcribe-shadow/id6462883096)
- **Visual / structure:** video/audio top half, bilingual subtitle strip below, playback and repeat controls around the line; delayed reveal holds words back until spoken; dark-mode-first, media-first layout.
- **What to steal:** Delayed Reveal as the default "listen first" state, revealed by a tap; single-sentence repeat with clear "your turn" indicator; media-on-top, drill-below split for tall phones.
- **What to avoid:** dense visual chrome around the subtitle strip; autoplay shadowing that gives no clear cue when it's your turn.

### 7. HelloChinese — speaking drill (green/red syllable read-aloud)

- **Name:** HelloChinese — speaking drill (green/red syllable read-aloud)
- **Source URL:** [apps.apple.com/us/app/hellochinese-learn-chinese/id1001507516](https://apps.apple.com/us/app/hellochinese-learn-chinese/id1001507516)
- **Visual / structure:** target line large in hanzi with pinyin above, mic button bottom-centre, per-character green/red colour as feedback; can replay own recording next to the model.
- **What to steal:** per-character colouring on the hanzi itself (not a score dial); recording lamp and mic in the thumb zone; playback of model vs self adjacent.
- **What to avoid (documented):** ASR pass/fail can green-light wrong tones and flags natives — do not present it as a tone score; no pitch curve or sandhi hint; no "why" explanation after red.

### 8. Pimsleur — Voice Coach cue + feedback screens (annotated PDF screenshots)

- **Name:** Pimsleur — Voice Coach cue + feedback screens (annotated PDF screenshots)
- **Source URL:** [Pimsleur_Voice_Coach_FAQ.pdf](https://d1enwirvb3djmg.cloudfront.net/Pimsleur-Guides-Booklets/Pimsleur_Voice_Coach_FAQ.pdf)
- **Visual / structure:** cue screen has native prompt, 1.0x speed control, "Tap to record", "Try it, now!", "Skip"; feedback has transcript of what was heard, word colours white/grey/red, Fair/Good/Excellent stars, and a draggable "coach" icon that back-chains any word; Practice vs Challenge modes.
- **What to steal:** record button as the one big control with skip as quiet secondary; tri-state word colouring (perfect/nearly/wrong) instead of a 0–100 number; back-chaining pronunciation breakdown as an optional helper.
- **What to avoid:** two divergent modes (Practice/Challenge) doubling the UI; hiding the written target until after recording if tone is the target.

### 9. Tonebird — pitch-curve drill + 5×4 Tone Map

- **Name:** Tonebird — pitch-curve drill + 5×4 Tone Map
- **Source URL:** [tonebird.app](https://tonebird.app/), [tonebird.app/about](https://tonebird.app/about/)
- **Visual / structure:** one syllable with tone-colour pinyin, speaker button, live pitch curve drawn over the native reference shape; minimal pair blocks (妈/麻/马/骂); Tone Map is a 4×5 grid of pair accuracy numbers; tone colours follow Pleco convention.
- **What to steal:** overlay model pitch line with learner line (not side-by-side waveforms) as the core "compare" visual; Tone Map cell grid as an honest weak-spot dashboard for 听/说; minimal pairs as large hanzi + pinyin rows.
- **What to avoid:** a bare accuracy number without the shape overlays; colour-only tone encoding (add tone-mark position).

### 10. Tembrica Shadowing Studio — live browser A/B-loop + waveform/pitch compare

- **Name:** Tembrica Shadowing Studio — live browser A/B-loop + waveform/pitch compare
- **Source URL:** [tembrica.com/en/shadowing-studio](https://tembrica.com/en/shadowing-studio)
- **Visual / structure:** reference waveform with two draggable loop handles, 0.5× pitch-preserved speed, record-along, then reference and take stacked with pitch contours; controls sit below the waveform, not over it.
- **What to steal:** draggable A/B loop handles for tone-minimal-pair slicing; stacked waveform + pitch-contour compare as actual information design (two rows, same time axis).
- **What to avoid:** waveform as decoration with no playhead or selection state; too many simultaneous sliders on a 390px screen.

## Direction 3 — Dificultad honesta (reveal-before-grade, honest progress)

### 11. Yazu — review session (tap reveal → swipe/button grade, interval preview, type-in diff)

- **Name:** Yazu — review session (tap reveal → swipe/button grade, interval preview, type-in diff)
- **Source URL:** [yazu.app/tour/today/review-session](https://yazu.app/tour/today/review-session/), rationale [yazu.app/blog/designing-a-review-screen](https://yazu.app/blog/designing-a-review-screen/)
- **Visual / structure:** one full-screen card; progress bar + "12 / 47" top; rating buttons appear only after flip, each showing next interval ("3d", "1mo"); while swiping, the proposed grade label is visible before release; two-button mode leaves Again/Good; typed answers get green/red char diff; bottom toolbar for undo/replay/flag; undo stack.
- **What to steal:** reveal-before-grade as a hard rule (no pre-flip grading); interval text on each grade button; proposed-grade ghost label during swipe; Again is the easiest, most deliberate action; session summary splits Again/Hard/Good/Easy.
- **What to avoid:** a second Space/double-tap auto-grading Good (documented footgun) — require an explicit deliberate grade in our loop.

### 12. Pleco — self-graded flashcard + 6-quality scoring with SRS intervals; tone-coloured hanzi

- **Name:** Pleco — self-graded flashcard + 6-quality scoring with SRS intervals; tone-coloured hanzi
- **Source URL:** [pleco.com/manual/android/flash](https://www.pleco.com/manual/android/flash/), [kevinstadler.github.io/pleco-flashcards](https://kevinstadler.github.io/pleco-flashcards/)
- **Visual / structure:** hanzi card in tone colours, one big "Reveal" button, after reveal Correct/Incorrect; optional 6-grade layout ("654321") or split 321/654; Android option shows next-interval consequence on the rating rows; bottom tabs Back/Change/Answer; card-count status bar.
- **What to steal:** tone-coloured hanzi as default Chinese typography ("satisfied 满意" legible at a glance); interval consequence shown inside the grade row; a Back/undo tab so honest misses are safe; 2-button loop with optional deeper grading.
- **What to avoid:** hidden scoring settings and a config maze (their manual warns Scoring is arcane); split grading that adds an extra tap per card.

### 13. Du Chinese — reading screen (pinyin-over-hanzi ruby) + 3-way SRS flashcard

- **Name:** Du Chinese — reading screen (pinyin-over-hanzi ruby) + 3-way SRS flashcard
- **Source URL:** [duchinese.net/blog/2021/04/14/welcome-to-du-chinese](https://duchinese.net/blog/2021/04/14/welcome-to-du-chinese/)
- **Visual / structure:** reading page with sentence-translation box at top, karaoke audio, pinyin stacked over characters (toggle 拼: all/difficult-only/tone-marks only), HSK-level coloured underlines, 4 CJK font choices; flashcards swipe left Forgot / right Got it, plus an "Almost" middle option; tap to reveal pinyin, then sentence, then translation.
- **What to steal:** staged reveal (pinyin → meaning → example sentence) as the "progressive help" ladder for Chinese cards; pinyin-above-hanzi ruby layout with a "difficult words only" default; almost state for partial knowledge.
- **What to avoid:** pinyin always-on (encourages ignoring hanzi); hiding pronunciation behind taps for a listening-first front; three-way swipe ambiguity on small screens.

## Uncertainty

Yazu's tour page images and Tonebird's site are product/marketing renderings rather than App Store captures; Glossika's shadowing page shows a video demo rather than stills; Revyl/Marvlous pages are third-party captures (real screens, not vendor).
