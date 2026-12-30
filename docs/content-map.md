# Content map — 汉语教程 第一册 (上/下) Drive inventory

Date: 2026-12-30

Verified Drive inventory of the 汉语教程 第一册 (上/下) textbooks and audio, plus the surrounding folders, so the lessons 1–20 pipeline is planned from real data. All folders were listed via `embeddedfolderview` and returned HTTP 200.

## Folder tree

All IDs below are Google Drive folder or file IDs.

```text
Materiales Educativos [1nPsSr1Ihhyn6AaYZ-_v4oap3ysGD-UNi]
├─ HSK (2.0) [1h4OFr1yBFdh_e0ludBZ4clyk1aG7XwpQ]
│  ├─ HSK 1 [1XXPN3c7ySeETaf-pGoF070mZC2KDXYM4]
│  ├─ HSK 4 [1ZRwv4s8jKF7LoMSVpwLQTig3iStaCk0x]
│  └─ HSK 5 级 材料 [1BnCZuhp4-saW-fRZzXDZlGSjlkSvJK5S]
├─ HSK (Versión 3.0) [1g84bwe_Y_aFtl67O3tjw0Nuw1d2jELeY]
│  ├─ HSK 1 (3.0) [1cg5KmbD5fgZTr70hjaDw2TgbJebb7wPM]
│  ├─ HSK 2 (3.0) [1QfQh3PCPi-gN6rRR7kd7YanLZLVNUS91]
│  ├─ HSK 3 (3.0) [1LQ9lk2i38SBBi9gS6oFEanc7kzzHVaXo]
│  └─ HSK 4 (3.0) [1IwhZywfpA9MtimJ2upXE36cn2qsrSyt6]
├─ YCT [1sluIrYSEX7I8Qla5eCiq_v0hhzDwc0tY]
│  └─ YCT 1..4 (4 folders)
└─ 汉语教程 Hanyu Jiaocheng [1NUBRyGx05QxNCp0NKfiGtXsyLFiTU2AA]
   ├─ Presentaciones [1meeyAnipbLkMVaiK2a6eoVj4k_ZHRk_k]
   │  └─ Presentaciones anteriores [1CDv7l5_VMWb4cVnryenotx5gouYZzgIA]
   │     └─ PDFs/PPTX for 第一课 你好, Leccion 2, etc.
   ├─ 学生材料 ｜ Materiales de Estudiantes. [13A8oIMLHaAHCA9cR4xlKrwkCMPJJvUpp]
   │  ├─ 1.Libros 汉语教程 Hanyu Jiaocheng [1onN8pgcQ2WBH3t1vbdDRdMYvwgLERVGu]
   │  │  ├─ 汉语教程 1 上 [1LVvWHvp7h4H5LYJ6QFT0KBsGT4WSLU77]
   │  │  │  ├─ Audio 汉语教程 1上 [1zr34sj5X7XAmLKnt_Y0uNKfw-TaZmEtG]
   │  │  │  │  └─ Hanyu Jiaocheng mp3 1-1 [13YKqt7ZpK_FCBPdM6Bvzfm35OwwuQWyy]
   │  │  │  └─ Hanyu Jiaocheng 1-1 (Edición Nueva).pdf [1Bkwz6JhvGL6pz6jX9N_o_43ht0YK6rrP]
   │  │  ├─ 汉语教程 1下 [1Y7D3-dfXtWmDc8yOnu2FVyD70mpd0jVa]
   │  │  │  ├─ Hanyu Jiaocheng mp3 1-下 [1OtnqKG1rO96JR0HSqzL6uZpsMIoJDjhi]
   │  │  │  └─ Hanhu Jiaocheng 1 下.pdf [1TXjrbfwKdrxR9epB1VHTRK_NmznEHglC]
   │  │  └─ 听力 Libro de Escucha 1 [12nny67gcs1cFFFvksR-KUsdddN5x9PK5]
   │  │     ├─ Hanyu Tingli Jiaocheng 1 (V3) Audio 2 [1wH4AuzDnkL4-CYJVlnBFapoP2QfToiCZ]
   │  │     │  └─ 25 lesson folders 第1课…第25课
   │  │     ├─ Hanyu Tingli Jiaocheng 1 (V3) (1).pdf [1rcg5qTZVkWnMPp2Pu4sKuAYa7buuTus1]
   │  │     └─ Hanyu Tingli Jiaocheng Study Reference 1 (V3) (1).pdf [1AGO3oqzmHdZrQXobp4xur4eCfv2q1gAc]
   │  ├─ Libros Adicionales [17CxnYkq1D5j7yW06n8U6MZ__mlJrEvXN]
   │  ├─ Recursos [1ugeNj-HiTyQTeM7Q73630cT3_sBVxhrw]
   │  └─ Videos [1pBjjAXq1ejU0lbQRPbgfcpvVn2aiymjP]
   └─ video1010473511.mp4 [17KS8muv0Rz0mDVG_ERC0GiyMEegtr6nm]
```

Note: the PRD path was stale — 1上, 1下, and 听力 live under 学生材料 → 1.Libros.

## Books and audio ranges

| Item | Drive ID | Type | Contents |
| --- | --- | --- | --- |
| Hanyu Jiaocheng 1-1 (Edición Nueva).pdf | `1Bkwz6JhvGL6pz6jX9N_o_43ht0YK6rrP` | PDF 第一册 上 | Lessons 1–15 (inferred from audio 01–15 + standard split; 21 MB scan, not OCR'd) |
| Hanhu Jiaocheng 1 下.pdf | `1TXjrbfwKdrxR9epB1VHTRK_NmznEHglC` | PDF 第一册 下 | Lessons 16–30 (confirmed locally for L17–18; 180-page scan; 39 MB) |
| Hanyu Jiaocheng mp3 1-1 | `13YKqt7ZpK_FCBPdM6Bvzfm35OwwuQWyy` | Audio | Files `00 汉语教程（第3版）第一册 上.mp3` + `01-1.mp3` … `15-4.mp3`; 60 mp3s = intro + 59 lesson tracks; lessons 1–15; 3–5 tracks/lesson |
| Hanyu Jiaocheng mp3 1-下 | `1OtnqKG1rO96JR0HSqzL6uZpsMIoJDjhi` | Audio | Files `00 汉语教程 第三版 第一册 下.mp3` + `16-1.mp3` … `25-4.mp3`; 40 mp3s = intro + 39 tracks; lessons 16–25; `22-4.mp3` absent (22 has 3); 16–21, 23–25 have 4. No 26–30. |
| Hanyu Tingli Jiaocheng 1 (V3) PDFs + audio folders 第1课–第25课 | `1wH4AuzDnkL4-CYJVlnBFapoP2QfToiCZ` (audio), `1rcg5qTZVkWnMPp2Pu4sKuAYa7buuTus1` (book), `1AGO3oqzmHdZrQXobp4xur4eCfv2q1gAc` (reference) | Audio + PDFs | Separate listening course, not the main-text audio. E.g. 第17课 has `17-1`..`17-10` (10 files); 第1课 has `1-1`..`1-9`. |
| chino para hispanohablantes 1.pdf | — | PDF | Supplementary, not 汉语教程 |
| Libro de caracteres y radicales BISU .pdf | — | PDF | Supplementary, not 汉语教程 |
| 0.中文入门 PDF, 1.第一课 你好 PDF/PPTX, 第二课 .pptx, Leccion2_Caracteres.*, flashcards | — | Mixed | Lessons 1–2 class material only |

## Coverage by lesson (1–20 plus beyond)

| Lessons | Book | Audio tracks | Track count / status |
| --- | --- | --- | --- |
| 1–2 | 1上 PDF | `01-1`..`01-4`, `02-1`..`02-4` | 4 each |
| 3–4 | 1上 | `03-1`..`03-5`, `04-1`..`04-5` | 5 each |
| 5–6 | 1上 | `05-1`..`05-4`, `06-1`..`06-4` | 4 each |
| 7–10 | 1上 | `07-1`..`07-3` … `10-1`..`10-3` | 3 each |
| 11 | 1上 | `11-1`..`11-5` | 5 |
| 12–15 | 1上 | `12-1`..`12-4` … `15-1`..`15-4` | 4 each |
| 16–20 | 1下 | `16-1`..`16-4` … `20-1`..`20-4` | 4 each |
| 21 | 1下 | `21-1`..`21-4` | 4 |
| 22 | 1下 | `22-1`..`22-3` | PARTIAL — missing `22-4.mp3` |
| 23–25 | 1下 | `23-1`..`23-4` … `25-1`..`25-4` | 4 each |
| 26–30 | 1下 PDF (assumed range) | none | NO audio files (absent from mp3 1-下) |

## Gaps and corrections

- **Owner guess correction:** 1上 = lessons 1–15; 1下 = lessons 16–30. Lesson 15 is in 1上, not 1下. Lessons 1–20 = 1上 (1–15) + 1下 (16–20).
- **Audio naming differs:** 1上 is zero-padded (`01-1.mp3`), 1下 is not (`16-1.mp3`); folder names differ (`mp3 1-1` vs `mp3 1-下`).
- **Track counts vary:** main audio is 4 tracks/lesson in 1下 for 16–21 and 23–25; 1上 has 3–5 tracks/lesson (3, 4, 11 have 5; 7–10 have 3). No per-track section mapping in filenames.
- **Transcription state:** only lessons 17 and 18 exist in `content/lessons/` (`.md` + `.json`); lessons 1–16 and 19–20 have no transcribed content. PDFs are scans, not OCR'd in this inventory.
- **Missing audio:** `22-4.mp3` absent; lessons 26–30 have no audio.
- **Missing volume PDFs:** only 第一册 上/下 exist; no 第二册/第三册 PDFs or audio in Drive.
- **听力 is separate:** the 听力 audio is a separate 25-lesson course, not a replacement for the main audio.

## URLs

- Root: https://drive.google.com/drive/folders/1nPsSr1Ihhyn6AaYZ-_v4oap3ysGD-UNi
- 汉语教程: https://drive.google.com/drive/folders/1NUBRyGx05QxNCp0NKfiGtXsyLFiTU2AA
- 1.Libros: https://drive.google.com/drive/folders/1onN8pgcQ2WBH3t1vbdDRdMYvwgLERVGu
- 1上 PDF: https://drive.google.com/file/d/1Bkwz6JhvGL6pz6jX9N_o_43ht0YK6rrP/view
- 1下 PDF: https://drive.google.com/file/d/1TXjrbfwKdrxR9epB1VHTRK_NmznEHglC/view
- 1上 audio: https://drive.google.com/drive/folders/13YKqt7ZpK_FCBPdM6Bvzfm35OwwuQWyy
- 1下 audio: https://drive.google.com/drive/folders/1OtnqKG1rO96JR0HSqzL6uZpsMIoJDjhi
- Download template: https://drive.google.com/uc?export=download&id=<FILE_ID>

## What this means next

- Only lessons 17–18 are transcribed today; lessons 1–16 and 19–20 still need transcription/ingestion.
- Main-text audio is available for all lessons 1–20.
- `22-4.mp3` is missing (outside the 1–20 scope).
- Lessons 26–30 have a text range in the 1下 PDF but no audio.
- The 听力 course is separate and does not replace the main-text audio.
