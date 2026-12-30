# Lessons 1–20 content map and ingestion (fuxi-yuxi)

Branch: `feat/lessons-1-20` · Status: active

Map the Drive textbook scans and audio for 汉语教程 第一册 (上/下) and extend structured lesson content from 17–18 to lessons 1–20.

## Specs

S1 — Owner request (verbatim): "mapear los libros de drive que te pase y de los audios para transcribirlos y poder trabajar con estos audios y textos y ejercicios del libro de las leccioens desde 1 a 20 o del libro primera parte de 1 a 15 y de libro segunda parte de 15 a 20 creo o mas".

S2 — Verified Drive facts (2026-12-30 inventory): 第一册 上 PDF = lessons 1–15; 第一册 下 PDF = lessons 16–30; audio 第一册 上 = 59 tracks `01-1..15-4` (3–5 per lesson); audio 第一册 下 = 39 tracks `16-1..25-4` (22-4.mp3 missing; no 26–30 audio); 听力 course (25 lessons) is separate and not the main-text audio; only lessons 17 and 18 exist under `content/lessons/` today.

S3 — Existing content contract holds for any new lesson: JSON under `content/lessons/` validated by `content/schema/lesson.schema.json` + `scripts/validate-lessons.mjs`, positive-integer `sourcePage` on every sentence/exercise item/vocab row, deterministic converter (`scripts/md-to-lesson-json.mjs`), and audio mirrored at build time from `content/audio/manifest.json` (no Drive fetch at runtime).

S4 — Lessons 17 and 18 remain the reference implementation; new lessons must pass the same validation and the sync-lessons gate.

## Tasks

T1 · Record the Drive content inventory at docs/content-map.md (folder tree, book→lesson ranges, audio tracks per lesson, gaps, URLs) · S1, S2 · gentle-ai-worker · commit: yes
T2 · Extend content/audio/manifest.json to lessons 1–20 from the Drive audio folders (1上 01–15, 1下 16–20), verifying with the existing resolve script without downloading mp3s · S2, S3 · gentle-ai-worker · commit: 0298b40 (manifest 40→100 entries: 1上 60 incl. intro + 1下 40 preserved; resolve-audio repeatable --folder multi-folder merge + source.folderIds; 46 tests pass; fetch-audio/vercel.json build fetch still only 17-/18- — pending under T4)
T3 · Transcription/ingestion pipeline and content for lessons 1–16 and 19–20 (scan → md → validated JSON) · S1, S3, S4 · pilot lesson 16 done `891e68b` (content/lessons/16-你常去图书馆吗.md/.json, PDF 19–31, valid, 36 vocab / 29 sentences / 7 language points / 70 exercise items; unverified lines flagged); remaining: lessons 1–15, 19, 20
T4 · Lesson browse + audio build wiring for the 20 lessons · S2, S3 · pending

## Log

L1 · Owner request (verbatim): "mapear los libros de drive que te pase y de los audios para transcribirlos y poder trabajar con estos audios y textos y ejercicios del libro de las leccioens desde 1 a 20 o del libro primera parte de 1 a 15 y de libro segunda parte de 15 a 20 creo o mas".

L2 · Drive inventory (2026-12-30): 汉语教程 root `1NUBRyGx05QxNCp0NKfiGtXsyLFiTU2AA`; books under 学生材料 → 1.Libros `1onN8pgcQ2WBH3t1vbdDRdMYvwgLERVGu`: 1上 PDF `1Bkwz6JhvGL6pz6jX9N_o_43ht0YK6rrP` (lessons 1–15), 1下 PDF `1TXjrbfwKdrxR9epB1VHTRK_NmznEHglC` (16–30); audio 1上 folder `13YKqt7ZpK_FCBPdM6Bvzfm35OwwuQWyy` (intro + 59 lesson tracks 01-1..15-4), audio 1下 folder `1OtnqKG1rO96JR0HSqzL6uZpsMIoJDjhi` (intro + 39 tracks 16-1..25-4; 22-4.mp3 missing; no 26–30). PRD path for the audio folder was stale (folders live under 学生材料/1.Libros). Sister 听力 course has 25 lesson folders (9–10 mp3 each) plus two PDFs; separate course. Gaps for 1–20: text missing for lessons 1–16 and 19–20; audio present for all of 1–20 (22 beyond scope).

L3 · T2 done (0298b40): content/audio/manifest.json now has 100 entries resolved from live Drive listings — 1上 60 (00 intro + 01-1..15-4) and 1下 40 (00 intro + 16-1..25-4, 22-4 absent) — preserving the existing 40 entries byte-equivalent for file name and Drive id; scripts/resolve-audio.mjs gained repeatable --folder and a deterministic multi-folder merge (source.folderIds, source.folderId kept); scripts/audio.test.mjs pins lesson counts, non-empty ids, no 22-4 and 17/18 preservation; node --test scripts/*.test.mjs 46 pass. Pending for T4: fetch-audio.mjs --only accepts one prefix per call and vercel.json still fetches only 17- and 18-; precache size policy for 20 lessons of audio still to decide.

L4 · T3 pilot done (891e68b): no system OCR exists, so the pilot ran a temp-only venv (/tmp/fuxi-ocr) with rapidocr-onnxruntime 1.4.4 on PyMuPDF-rendered pages; probe on lesson 17 pages 32–36 matched the known lesson 17 text 250/250 Hanzi in order (pinyin tones lost by OCR and restored from standard readings). Lesson 16 range = PDF 19–31 (book pages 1–13), produced content/lessons/16-你常去图书馆吗.md + converter JSON, validator clean, script tests 46 pass. Human spot-check list is in the file (unverified inference in 练习 1, exercise answer phrasing, pinyin for 注释/语法 examples, Spanish glosses). The 1上 PDF on disk is "Hanyu Jiaocheng 1-1 (edición reciente).pdf" (21.7 MB) and the 1下 scan is the URL-encoded filename.
