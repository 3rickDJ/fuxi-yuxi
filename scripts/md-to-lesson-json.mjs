#!/usr/bin/env node
// Zero-dependency Lesson Markdown -> Lesson JSON converter for fuxi-yuxi (Node 24, ESM).
// Reads one lesson Markdown written to docs/lesson-content-template.md and emits one
// JSON document matching content/schema/lesson.schema.json. Anything it cannot parse
// or recover from the printed Markdown is a hard error naming the source line.

import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const manifestPath = path.join(repoRoot, 'content', 'audio', 'manifest.json');
const validatorPath = path.join(scriptDir, 'validate-lessons.mjs');

const USAGE = `Usage: node scripts/md-to-lesson-json.mjs <lesson.md> [--out <path>] [--stdout]

Converts one lesson markdown (docs/lesson-content-template.md) into lesson JSON
matching content/schema/lesson.schema.json. With no --out, writes <same stem>.json
next to the markdown file. --stdout prints the JSON without writing a file.
content/audio/manifest.json supplies the Drive ids; a referenced audio file missing
from the manifest is a hard error. The produced JSON is validated before it is written.`;

const CJK = /[\u3400-\u9fff]/;

function fail(label, line, message) {
  const where = line ? ` line ${line}` : '';
  throw new Error(`${label}:${where}: ${message}`);
}

function splitTableRow(raw, label, line) {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) {
    fail(label, line, `malformed table row: ${JSON.stringify(raw)}`);
  }
  return trimmed.slice(1, -1).split('|').map((cell) => cell.trim());
}

function parsePageRange(value, label, line, what) {
  const match = value.match(/(\d+)\s*[–-]\s*(\d+)/);
  if (!match) fail(label, line, `cannot parse ${what} page range from ${JSON.stringify(value)}`);
  const start = Number(match[1]);
  const end = Number(match[2]);
  if (start > end) fail(label, line, `${what} page range [${start}, ${end}] has start > end`);
  return [start, end];
}

function parseOptionalBookRange(text, label, line) {
  const match = text.match(/book p\.\s*(\d+)(?:\s*[–-]\s*(\d+))?/);
  if (!match) return null;
  const start = Number(match[1]);
  const end = Number(match[2] ?? match[1]);
  if (start > end) fail(label, line, `book page range [${start}, ${end}] has start > end`);
  return [start, end];
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function hasHan(value) {
  return CJK.test(value);
}

function pinyinNumber(value) {
  const digits = ['', 'yī', 'èr', 'sān', 'sì', 'wǔ', 'liù', 'qī', 'bā', 'jiǔ'];
  if (value < 10) return digits[value];
  if (value === 10) return 'shí';
  if (value < 20) return `shí${digits[value % 10]}`;
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${digits[tens]}shí${ones ? digits[ones] : ''}`;
}

// ---------------------------------------------------------------------------
// Metadata, sections and audio manifest
// ---------------------------------------------------------------------------

function splitLevel2Sections(lines) {
  const sections = [];
  let current = null;
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^##\s+(.*)$/);
    if (!match) continue;
    if (current) current.endIdx = i;
    current = {
      title: match[1].trim(),
      line: i + 1,
      startIdx: i + 1,
      endIdx: lines.length,
    };
    sections.push(current);
  }
  return sections;
}

function requireSection(sections, keyword, displayName, label) {
  const matches = sections.filter((section) => section.title.includes(keyword));
  if (matches.length === 0) fail(label, null, `missing required section "## ${displayName}"`);
  if (matches.length > 1) {
    fail(label, matches[1].line, `duplicate section "## ${displayName}"`);
  }
  return matches[0];
}

function parseMetadataTable(lines, label) {
  const headerIdx = lines.findIndex((line) => /^\|\s*Field\s*\|\s*Value\s*\|\s*$/.test(line.trim()));
  if (headerIdx < 0) fail(label, null, 'missing metadata table "| Field | Value |"');
  const headerLine = headerIdx + 1;
  if (!/^\|\s*-+\s*\|\s*-+\s*\|\s*$/.test(lines[headerIdx + 1]?.trim() ?? '')) {
    fail(label, headerLine + 1, 'malformed metadata table separator row');
  }
  const fields = new Map();
  for (let i = headerIdx + 2; i < lines.length; i += 1) {
    const raw = lines[i].trim();
    if (!raw.startsWith('|')) break;
    const cells = splitTableRow(lines[i], label, i + 1);
    if (cells.length !== 2) {
      fail(label, i + 1, `metadata row must have 2 cells, got ${cells.length}`);
    }
    if (!cells[0]) fail(label, i + 1, 'metadata row has an empty field name');
    fields.set(cells[0], { value: cells[1], line: i + 1 });
  }
  return fields;
}

function getMetaField(fields, name, label, headerLine) {
  const entry = fields.get(name);
  if (!entry) fail(label, headerLine, `metadata table is missing required row "${name}"`);
  return entry;
}

function audioSectionForLabel(rest, label, line) {
  if (/^课文（一）/.test(rest)) return 'text-1';
  if (/^课文（二）/.test(rest)) return 'text-2';
  if (/^生词/.test(rest)) return 'vocab';
  const exercise = rest.match(/^练习\s+(\d+)/);
  if (exercise) return `exercise-${exercise[1]}`;
  if (/^朗读/.test(rest)) return 'reading';
  if (/^语音/.test(rest)) return 'phonetics';
  if (/^注释/.test(rest)) return 'notes';
  if (/^语法/.test(rest)) return 'grammar';
  fail(label, line, `cannot map audio target to a section: ${JSON.stringify(rest)}`);
}

function parseAudioMappings(value, label, line, manifestFiles) {
  const pieces = value.split(/<br\s*\/?>/i).map((piece) => piece.trim()).filter(Boolean);
  if (pieces.length === 0) fail(label, line, 'audio mapping row is empty');
  const mappings = [];
  const seenFiles = new Set();
  for (const piece of pieces) {
    const match = piece.match(/`([^`]+\.mp3)`\s*→\s*(.+)$/);
    if (!match) {
      fail(label, line, `cannot parse audio mapping entry: ${JSON.stringify(piece)}`);
    }
    const file = match[1].trim();
    const rest = match[2].trim();
    if (seenFiles.has(file)) fail(label, line, `duplicate audio mapping for ${JSON.stringify(file)}`);
    seenFiles.add(file);
    const manifestEntry = manifestFiles.get(file);
    if (!manifestEntry) {
      fail(
        label,
        line,
        `audio file ${JSON.stringify(file)} is not declared in content/audio/manifest.json`,
      );
    }
    const section = audioSectionForLabel(rest, label, line);
    mappings.push({
      file,
      driveId: manifestEntry.driveId,
      section,
      bookRange: parseOptionalBookRange(rest, label, line),
    });
  }
  return mappings;
}

function parseSectionPagesLine(line, label, lineNo) {
  const map = new Map();
  const normalized = line.replace(/\s+/g, ' ').trim();
  const pattern = /(课文（[一二三四五六七八九十]+）|生词|注释|语法|语音|练习\s*\d+\s*[–-]\s*\d+)\s*(?:·\s*)?(\d+)\s*[–-]\s*(\d+)\s*\/\s*(\d+)\s*[–-]\s*(\d+)/g;
  for (const match of normalized.matchAll(pattern)) {
    const key = match[1].replace(/\s+/g, ' ');
    map.set(key, {
      book: [Number(match[2]), Number(match[3])],
      pdf: [Number(match[4]), Number(match[5])],
    });
  }
  if (map.size === 0) fail(label, lineNo, 'cannot parse "Section pages on the scan" line');
  return map;
}

// ---------------------------------------------------------------------------
// 课文 Text
// ---------------------------------------------------------------------------

function splitSubHeadingsChecked(lines, startIdx, endIdx, prefix, label, context) {
  const groups = [];
  let current = null;
  const pattern = new RegExp(`^${prefix}\\s+(.*)$`);
  for (let i = startIdx; i < endIdx; i += 1) {
    const match = lines[i].match(pattern);
    if (!match) continue;
    if (current) current.endIdx = i;
    current = { title: match[1].trim(), line: i + 1, startIdx: i + 1, endIdx };
    groups.push(current);
  }
  if (current) current.endIdx = endIdx;
  const firstHeadingLine = groups.length > 0 ? groups[0].line - 1 : endIdx;
  for (let i = startIdx; i < firstHeadingLine; i += 1) {
    if (lines[i].trim()) {
      fail(label, i + 1, `unexpected text before subsection heading in ${context}: ${lines[i].trim()}`);
    }
  }
  return groups;
}

function parseTextPartLines(lines, group, label, partIndex, number, audioBySection, pages) {
  const sectionId = `text-${partIndex}`;
  const parsedLines = [];
  for (let i = group.startIdx; i < group.endIdx; i += 1) {
    const text = lines[i].trim();
    if (!text) continue;
    const lineNo = i + 1;
    if (/^（.*）$/.test(text)) {
      parsedLines.push({
        id: `text-${number}-${partIndex}-${pad2(parsedLines.length + 1)}`,
        kind: 'narration',
        hanzi: text,
        line: lineNo,
      });
      continue;
    }
    const colon = text.indexOf('：');
    if (colon <= 0 || colon === text.length - 1) {
      fail(
        label,
        lineNo,
        `unparseable 课文 line in "${group.title}": expected "speaker：hanzi" or "（narration）"`,
      );
    }
    const speaker = text.slice(0, colon).trim();
    const hanzi = text.slice(colon + 1).trim();
    if (!speaker || !hanzi) {
      fail(label, lineNo, `unparseable 课文 line in "${group.title}": empty speaker or hanzi`);
    }
    parsedLines.push({
      id: `text-${number}-${partIndex}-${pad2(parsedLines.length + 1)}`,
      kind: 'dialogue',
      speaker,
      hanzi,
      line: lineNo,
    });
  }
  if (parsedLines.length === 0) {
    fail(label, group.line, `text part "${group.title}" has no lines`);
  }
  const audioRef = audioBySection.get(sectionId) ?? null;
  const sourcePage = pages?.book?.[0];
  const textLines = parsedLines.map((line) => {
    const out = {
      id: line.id,
      kind: line.kind,
    };
    if (line.speaker) out.speaker = line.speaker;
    out.hanzi = line.hanzi;
    if (audioRef !== null) out.audioRef = audioRef;
    if (sourcePage !== undefined) out.sourcePage = sourcePage;
    return out;
  });
  return { sectionId, parsedLines, textLines };
}

function parsePinyinEntries(lines, group, label) {
  const entries = [];
  let waiting = null;
  for (let i = group.startIdx; i < group.endIdx; i += 1) {
    const text = lines[i].trim();
    if (!text || text.startsWith('>')) continue;
    const lineNo = i + 1;
    if (text.startsWith('（') && text.endsWith('）')) {
      const inner = text.slice(1, -1).trim();
      if (hasHan(inner)) {
        if (waiting) {
          fail(label, waiting.line, `narration line "${waiting.rawHanzi}" has no pinyin line`);
        }
        waiting = { rawHanzi: text, pinyin: null, speakerPinyin: null, line: lineNo };
        entries.push(waiting);
      } else {
        if (!waiting) fail(label, lineNo, `pinyin narration line has no preceding hanzi line`);
        waiting.pinyin = inner;
        waiting = null;
      }
      continue;
    }
    const parts = text.split(/\s+—\s+/);
    if (parts.length !== 2) {
      fail(label, lineNo, `unparseable pinyin line in "${group.title}": ${JSON.stringify(text)}`);
    }
    if (waiting) fail(label, waiting.line, `narration line "${waiting.rawHanzi}" has no pinyin line`);
    const left = parts[0].trim();
    const right = parts[1].trim();
    const speakerMatch = right.match(/^([^:：]+)[：:]\s*(.+)$/);
    if (!speakerMatch) {
      fail(label, lineNo, `pinyin line must be "Speaker: pinyin", got ${JSON.stringify(right)}`);
    }
    entries.push({
      rawHanzi: left,
      pinyin: speakerMatch[2].trim(),
      speakerPinyin: speakerMatch[1].trim(),
      line: lineNo,
    });
  }
  if (waiting) fail(label, waiting.line, `narration line "${waiting.rawHanzi}" has no pinyin line`);
  return entries;
}

function parseTranslationEntries(lines, group, label) {
  const entries = [];
  for (let i = group.startIdx; i < group.endIdx; i += 1) {
    const text = lines[i].trim();
    if (!text || text.startsWith('>')) continue;
    const lineNo = i + 1;
    if (/^（.*）$/.test(text)) {
      entries.push({ kind: 'narration', spanish: text.slice(1, -1).trim(), line: lineNo });
      continue;
    }
    const match = text.match(/^([^:：]+)[：:]\s*(.+)$/);
    if (!match) {
      fail(label, lineNo, `unparseable translation line in "${group.title}": ${JSON.stringify(text)}`);
    }
    entries.push({ kind: 'dialogue', spanish: match[2].trim(), line: lineNo });
  }
  return entries;
}

function parseTextSection(section, lines, label, number, audioBySection, audioMappingBySection, sectionPagesMap, pdfOffset) {
  const groups = splitSubHeadingsChecked(lines, section.startIdx, section.endIdx, '###', label, '## 课文 Text');
  const pinyinGroup = groups.find((group) => /^拼音/.test(group.title));
  const translationGroup = groups.find((group) => /^Traducción/i.test(group.title));
  if (!pinyinGroup) fail(label, section.line, '课文 Text: missing "### 拼音" subsection');
  if (!translationGroup) fail(label, section.line, '课文 Text: missing "### Traducción" subsection');
  const textGroups = groups.filter((group) => group !== pinyinGroup && group !== translationGroup);
  if (textGroups.length === 0) fail(label, section.line, '课文 Text has no text parts');

  const pagesFor = (sectionLabel, fallbackBookRange) => {
    const fromLine = sectionPagesMap.get(sectionLabel);
    if (fromLine) return fromLine;
    if (fallbackBookRange) {
      return {
        book: [...fallbackBookRange],
        pdf: [fallbackBookRange[0] + pdfOffset, fallbackBookRange[1] + pdfOffset],
      };
    }
    return null;
  };

  // Parse text parts first.
  const textParts = [];
  for (let index = 0; index < textGroups.length; index += 1) {
    const group = textGroups[index];
    const partNumber = index + 1;
    const sectionId = `text-${partNumber}`;
    const labelMatch = group.title.match(/^（([一二三四五六七八九十]+)）/);
    const sectionLabel = labelMatch ? `课文（${labelMatch[1]}）` : `课文（${partNumber}）`;
    const pages = pagesFor(sectionLabel, audioMappingBySection.get(sectionId)?.bookRange ?? null);
    const parsed = parseTextPartLines(lines, group, label, partNumber, number, audioBySection, pages);
    textParts.push({ group, partNumber, sectionId, pages, ...parsed });
  }

  // Pair 拼音 entries with text lines.
  const pinyinSubs = splitSubHeadingsChecked(lines, pinyinGroup.startIdx, pinyinGroup.endIdx, '####', label, '### 拼音');
  if (pinyinSubs.length !== textParts.length) {
    fail(label, pinyinGroup.line, `拼音 has ${pinyinSubs.length} subsection(s), expected ${textParts.length}`);
  }
  for (let index = 0; index < textParts.length; index += 1) {
    const part = textParts[index];
    const sub = pinyinSubs[index];
    if (sub.title !== part.group.title) {
      fail(label, sub.line, `拼音 subsection "${sub.title}" does not match text part "${part.group.title}"`);
    }
    const entries = parsePinyinEntries(lines, sub, label);
    if (entries.length !== part.parsedLines.length) {
      fail(
        label,
        sub.line,
        `拼音 subsection "${sub.title}" has ${entries.length} line(s), expected ${part.parsedLines.length}`,
      );
    }
    for (let lineIndex = 0; lineIndex < part.parsedLines.length; lineIndex += 1) {
      const line = part.parsedLines[lineIndex];
      const entry = entries[lineIndex];
      const expectedRaw = line.kind === 'narration' ? line.hanzi : `${line.speaker}：${line.hanzi}`;
      if (entry.rawHanzi !== expectedRaw) {
        fail(
          label,
          entry.line,
          `pinyin line "${entry.rawHanzi}" does not match 课文 line "${expectedRaw}"`,
        );
      }
      part.textLines[lineIndex].pinyin = entry.pinyin;
      if (line.kind === 'dialogue') part.textLines[lineIndex].speakerPinyin = entry.speakerPinyin;
    }
  }

  // Pair Traducción entries with text lines.
  const translationSubs = splitSubHeadingsChecked(
    lines,
    translationGroup.startIdx,
    translationGroup.endIdx,
    '####',
    label,
    '### Traducción',
  );
  if (translationSubs.length !== textParts.length) {
    fail(
      label,
      translationGroup.line,
      `Traducción has ${translationSubs.length} subsection(s), expected ${textParts.length}`,
    );
  }
  for (let index = 0; index < textParts.length; index += 1) {
    const part = textParts[index];
    const sub = translationSubs[index];
    if (sub.title !== part.group.title) {
      fail(label, sub.line, `Traducción subsection "${sub.title}" does not match text part "${part.group.title}"`);
    }
    const entries = parseTranslationEntries(lines, sub, label);
    if (entries.length !== part.parsedLines.length) {
      fail(
        label,
        sub.line,
        `Traducción subsection "${sub.title}" has ${entries.length} line(s), expected ${part.parsedLines.length}`,
      );
    }
    for (let lineIndex = 0; lineIndex < part.parsedLines.length; lineIndex += 1) {
      const line = part.parsedLines[lineIndex];
      const entry = entries[lineIndex];
      if (entry.kind !== line.kind) {
        fail(
          label,
          entry.line,
          `Translated line kind (${entry.kind}) does not match 课文 line kind (${line.kind})`,
        );
      }
      part.textLines[lineIndex].spanish = entry.spanish;
    }
  }

  const text = [];
  const sections = [];
  for (const part of textParts) {
    text.push(...part.textLines);
    const sectionOut = {
      id: part.sectionId,
      kind: 'text',
      title: part.group.title,
    };
    if (part.pages) sectionOut.sourcePages = part.pages;
    sectionOut.itemIds = part.textLines.map((line) => line.id);
    sections.push(sectionOut);
  }
  return { text, sections, textParts };
}

// ---------------------------------------------------------------------------
// 生词 New words
// ---------------------------------------------------------------------------

function findTable(lines, startIdx, endIdx, label, context) {
  let i = startIdx;
  while (i < endIdx && !lines[i].trim().startsWith('|')) i += 1;
  if (i >= endIdx) fail(label, startIdx + 1, `${context}: missing table`);
  const headerLine = i + 1;
  const headerCells = splitTableRow(lines[i], label, i + 1);
  i += 1;
  if (i >= endIdx || !lines[i].trim().startsWith('|')) {
    fail(label, headerLine + 1, `${context}: missing table separator row`);
  }
  const separatorCells = splitTableRow(lines[i], label, i + 1);
  if (
    separatorCells.length !== headerCells.length ||
    !separatorCells.every((cell) => /^:?-{3,}:?$/.test(cell))
  ) {
    fail(label, i + 1, `${context}: malformed table separator row`);
  }
  i += 1;
  const rows = [];
  while (i < endIdx && lines[i].trim().startsWith('|')) {
    const cells = splitTableRow(lines[i], label, i + 1);
    if (cells.length !== headerCells.length) {
      fail(label, i + 1, `${context}: expected ${headerCells.length} cells, got ${cells.length}`);
    }
    rows.push({ cells, line: i + 1 });
    i += 1;
  }
  return { headerCells, headerLine, rows };
}

function parseVocabSection(section, lines, label, number, sectionPagesMap, audioBySection, manifestFiles, pdfOffset) {
  const table = findTable(lines, section.startIdx, section.endIdx, label, '## 生词 New words');
  const expectedHeader = ['汉字', '拼音', '词性', 'English gloss (CC-CEDICT style)', 'Spanish gloss', 'audio ref'];
  if (table.headerCells.length !== expectedHeader.length) {
    fail(
      label,
      table.headerLine,
      `生词 table header has ${table.headerCells.length} columns, expected ${expectedHeader.length}`,
    );
  }
  for (let i = 0; i < expectedHeader.length; i += 1) {
    if (table.headerCells[i] !== expectedHeader[i]) {
      fail(
        label,
        table.headerLine,
        `生词 table column ${i + 1} is ${JSON.stringify(table.headerCells[i])}, expected ${JSON.stringify(expectedHeader[i])}`,
      );
    }
  }
  const effectivePages = sectionPagesMap.get('生词') ?? null;
  const sourcePage = effectivePages?.book?.[0];
  const vocab = table.rows.map((row, index) => {
    const [hanzi, pinyin, pos, english, spanish, audioCell] = row.cells;
    if (!hanzi || !pinyin || !pos || !english || !spanish) {
      fail(label, row.line, `生词 row ${index + 1} has an empty required cell`);
    }
    let audioRef = null;
    if (audioCell && audioCell !== '—' && audioCell !== '-') {
      audioRef = audioCell;
      if (!manifestFiles.has(audioRef)) {
        fail(
          label,
          row.line,
          `audio file ${JSON.stringify(audioRef)} is not declared in content/audio/manifest.json`,
        );
      }
    }
    const item = {
      id: `vocab-${number}-${pad2(index + 1)}`,
      hanzi,
      pinyin,
      pos,
      english,
      spanish,
      audioRef,
      cedictId: null,
      hskLevel: null,
    };
    if (sourcePage !== undefined) item.sourcePage = sourcePage;
    return item;
  });
  if (vocab.length === 0) fail(label, section.line, '生词 table has no data rows');
  const sectionOut = {
    id: 'vocab',
    kind: 'vocabulary',
    title: '生词',
  };
  if (effectivePages) sectionOut.sourcePages = effectivePages;
  sectionOut.itemIds = vocab.map((item) => item.id);
  return { vocab, section: sectionOut };
}

// ---------------------------------------------------------------------------
// 语言点 Language points
// ---------------------------------------------------------------------------

function parseLanguagePointsSection(section, lines, label, number, sectionPagesMap, pdfOffset) {
  const groups = splitSubHeadingsChecked(
    lines,
    section.startIdx,
    section.endIdx,
    '###',
    label,
    '## 语言点 Language points',
  );
  if (groups.length === 0) fail(label, section.line, '语言点 Language points has no parts');
  const points = [];
  const sectionsOut = [];

  for (const group of groups) {
    let kind;
    let title;
    if (group.title.includes('注释')) {
      kind = 'notes';
      title = '注释';
    } else if (group.title.includes('语法')) {
      kind = 'grammar';
      title = '语法';
    } else if (group.title.includes('语音')) {
      kind = 'phonetics';
      title = '语音';
    } else {
      fail(label, group.line, `unparseable language-point heading: ${JSON.stringify(group.title)}`);
    }
    const bookRange = parseOptionalBookRange(group.title, label, group.line);
    let pages = sectionPagesMap.get(title) ?? null;
    if (!pages && bookRange) {
      pages = {
        book: [...bookRange],
        pdf: [bookRange[0] + pdfOffset, bookRange[1] + pdfOffset],
      };
    }
    const sourcePage = pages?.book?.[0];

    const rawPoints = [];
    let current = null;
    for (let i = group.startIdx; i < group.endIdx; i += 1) {
      const text = lines[i].trim();
      if (!text) continue;
      const lineNo = i + 1;
      const pointMatch = text.match(/^(\d+)\.\s+\*\*(.+?)\*\*\s+—\s+(.+)$/);
      if (pointMatch) {
        if (current) rawPoints.push(current);
        current = {
          num: Number(pointMatch[1]),
          title: pointMatch[2].trim(),
          explanation: pointMatch[3].trim(),
          bullets: [],
          line: lineNo,
        };
        continue;
      }
      if (/^\d+\.\s/.test(text)) {
        fail(label, lineNo, `unparseable language point heading in "${group.title}"`);
      }
      const bulletMatch = text.match(/^-\s+(.+)$/);
      if (bulletMatch) {
        if (!current) fail(label, lineNo, `language point bullet before any numbered point in "${group.title}"`);
        current.bullets.push({ text: bulletMatch[1].trim(), line: lineNo });
        continue;
      }
      fail(label, lineNo, `unparseable line in language points "${group.title}": ${JSON.stringify(text)}`);
    }
    if (current) rawPoints.push(current);
    if (rawPoints.length === 0) fail(label, group.line, `language point part "${group.title}" has no points`);

    const partIds = [];
    for (const rawPoint of rawPoints) {
      const examples = [];
      let explanation = rawPoint.explanation.replace(/\*\*/g, '');
      for (const bullet of rawPoint.bullets) {
        if (bullet.text.includes(' / ')) {
          const splitAt = bullet.text.indexOf(' / ');
          const hanzi = bullet.text.slice(0, splitAt).trim();
          const rest = bullet.text.slice(splitAt + 3).trim();
          if (!hanzi || !rest) {
            fail(label, bullet.line, `unparseable language point example: ${JSON.stringify(bullet.text)}`);
          }
          let pinyin = rest;
          let spanish;
          const lastOpen = rest.lastIndexOf(' (');
          if (lastOpen > 0 && rest.endsWith(')')) {
            pinyin = rest.slice(0, lastOpen).trim();
            spanish = rest.slice(lastOpen + 2, -1).trim();
          }
          if (!pinyin) fail(label, bullet.line, `language point example has no pinyin: ${JSON.stringify(bullet.text)}`);
          const example = { hanzi };
          example.pinyin = pinyin;
          if (spanish) example.spanish = spanish;
          examples.push(example);
        } else {
          // Prose bullet inside a grammar point (negative form, word order, ...).
          explanation = `${explanation}\n${bullet.text.replace(/\*\*/g, '')}`;
        }
      }
      const id = `${kind}-${number}-${pad2(rawPoint.num)}`;
      partIds.push(id);
      const point = {
        id,
        kind,
        title: rawPoint.title,
        explanation,
      };
      if (sourcePage !== undefined) point.sourcePage = sourcePage;
      if (examples.length > 0) point.examples = examples;
      points.push(point);
    }
    const sectionOut = {
      id: kind,
      kind,
      title,
    };
    if (pages) sectionOut.sourcePages = pages;
    sectionOut.itemIds = partIds;
    sectionsOut.push(sectionOut);
  }
  return { languagePoints: points, sections: sectionsOut };
}

// ---------------------------------------------------------------------------
// 朗读 Reading aloud
// ---------------------------------------------------------------------------

function parseReadingSection(section, lines, label, number, sectionPagesMap, manifestFiles) {
  const table = findTable(lines, section.startIdx, section.endIdx, label, '## 朗读 Reading aloud');
  if (table.headerCells.length !== 2) {
    fail(label, table.headerLine, `朗读 table header has ${table.headerCells.length} columns, expected 2`);
  }
  let audioRef = null;
  for (let i = section.startIdx; i < table.headerLine - 1; i += 1) {
    const match = lines[i].match(/`([^`]+\.mp3)`/);
    if (match) {
      audioRef = match[1];
      if (!manifestFiles.has(audioRef)) {
        fail(
          label,
          i + 1,
          `audio file ${JSON.stringify(audioRef)} is not declared in content/audio/manifest.json`,
        );
      }
      break;
    }
  }
  const pages = sectionPagesMap.get('语音') ?? null;
  const sourcePage = pages?.book?.[0];
  if (sourcePage === undefined) {
    fail(label, section.line, '朗读 Reading aloud: cannot determine sourcePage (missing 语音 page range)');
  }
  const sentences = table.rows.map((row, index) => {
    const [hanzi, pinyin] = row.cells;
    if (!hanzi || !pinyin) {
      fail(label, row.line, `朗读 row ${index + 1} has an empty cell`);
    }
    const sentence = {
      id: `sent-${number}-${pad2(index + 1)}`,
      hanzi,
      pinyin,
    };
    if (audioRef !== null) sentence.audioRef = audioRef;
    sentence.sourcePage = sourcePage;
    return sentence;
  });
  if (sentences.length === 0) fail(label, section.line, '朗读 table has no rows');
  const sectionOut = { id: 'reading', kind: 'reading', title: '朗读' };
  if (pages) sectionOut.sourcePages = pages;
  sectionOut.itemIds = sentences.map((sentence) => sentence.id);
  return { sentences, section: sectionOut };
}

// ---------------------------------------------------------------------------
// 练习 Exercises + 答案 Answers
// ---------------------------------------------------------------------------

function parseInlineNumbered(line, lineNo, label, section) {
  const re = /(?:^|[\u3000 ]+)(\d+)\.\s*/g;
  const matches = [...line.matchAll(re)];
  if (matches.length === 0 || matches[0].index !== 0) {
    fail(label, lineNo, `unparseable numbered item in exercise "${section}": ${JSON.stringify(line)}`);
  }
  const entries = [];
  for (let index = 0; index < matches.length; index += 1) {
    const match = matches[index];
    const start = match.index + match[0].length;
    const end = index + 1 < matches.length ? matches[index + 1].index : line.length;
    entries.push({ num: Number(match[1]), text: line.slice(start, end).trim() });
  }
  return entries;
}

function parseExerciseHeading(group, label, number, manifestFiles, pdfOffset) {
  const match = group.title.match(/^(\d+)\s+(.+)$/);
  if (!match) fail(label, group.line, `unparseable exercise heading: ${JSON.stringify(group.title)}`);
  const num = Number(match[1]);
  let rest = match[2].trim();
  let meta = '';
  const paren = rest.match(/\s*\(([^()]*)\)\s*$/);
  if (paren && /(?:book p\.|\.mp3)/.test(paren[1])) {
    meta = paren[1];
    rest = rest.slice(0, paren.index).trim();
  }
  const titleMatch = rest.match(/^(.+?)\s+([A-Za-z]{2,}.*)$/);
  if (!titleMatch) {
    fail(label, group.line, `unparseable exercise title ${JSON.stringify(rest)} (expected Chinese + English)`);
  }
  const zh = titleMatch[1].trim();
  const en = titleMatch[2].trim();
  const bookRange = parseOptionalBookRange(meta, label, group.line);
  const audioMatch = meta.match(/`([^`]+\.mp3)`/);
  if (audioMatch && !manifestFiles.has(audioMatch[1])) {
    fail(
      label,
      group.line,
      `audio file ${JSON.stringify(audioMatch[1])} is not declared in content/audio/manifest.json`,
    );
  }
  return {
    num,
    zh,
    en,
    section: `${num} ${zh} ${en}`,
    bookRange,
    pages: bookRange
      ? {
        book: [...bookRange],
        pdf: [bookRange[0] + pdfOffset, bookRange[1] + pdfOffset],
      }
      : null,
    headingLine: group.line,
  };
}

function parseExerciseBody(lines, group, label, section) {
  const bodyItems = new Map();
  const blockquotes = [];
  for (let i = group.startIdx; i < group.endIdx; i += 1) {
    const raw = lines[i];
    const text = raw.trim();
    if (!text) continue;
    if (text.startsWith('>')) {
      blockquotes.push({ text: text.replace(/^>\s?/, '').trim(), line: i + 1 });
      continue;
    }
    if (/^\d+\.\s*/.test(text)) {
      const entries = parseInlineNumbered(text, i + 1, label, section);
      for (const entry of entries) {
        if (bodyItems.has(entry.num)) {
          fail(label, i + 1, `duplicate item number ${entry.num} in exercise "${section}"`);
        }
        bodyItems.set(entry.num, { num: entry.num, text: entry.text, line: i + 1 });
      }
      continue;
    }
    fail(label, i + 1, `unparseable line in exercise "${section}": ${JSON.stringify(text)}`);
  }
  return { bodyItems, blockquotes };
}

function buildBlockquotePrompts(blockquotes, label) {
  const map = new Map();
  let current = null;
  for (const entry of blockquotes) {
    const match = entry.text.match(/^（(\d+)）\s*(.*)$/);
    if (match) {
      current = { num: Number(match[1]), lines: [entry.text], line: entry.line };
      map.set(current.num, current);
    } else if (current && entry.text !== '') {
      current.lines.push(entry.text);
    }
  }
  const prompts = new Map();
  for (const [num, entry] of map) {
    prompts.set(num, { text: entry.lines.join('\n'), line: entry.line });
  }
  return prompts;
}

function parseAnswerLabel(text) {
  return text.match(/^\*\*答案[^*]*\*\*:?\s*(.*)$/);
}

function cleanAnswerText(value) {
  let out = value.trim();
  out = out.replace(/^按书上范例[:：]\s*/, '');
  out = out.replace(/^可替换的拒绝[:：]\s*/, '');
  out = out.replace(/^[AB][:：]\s*/, '');
  return out.trim();
}

function normalizeAnswer(value) {
  return value.replace(/[。！？!?]+$/u, '').trim();
}

function parseAnswerSegment(segment, label, section, itemNum) {
  const text = segment.text.trim();
  const line = segment.line;
  if (!text) fail(label, line, `empty answer in "${section}" item ${itemNum}`);

  if (text.includes(' — ')) {
    const splitAt = text.indexOf(' — ');
    const left = text.slice(0, splitAt).trim();
    const right = text.slice(splitAt + 3).trim();
    const leftParts = left.split(' / ').map((part) => part.trim()).filter(Boolean);
    if (leftParts.length === 0 || !leftParts.some((part) => hasHan(part))) {
      fail(label, line, `answer has no hanzi in "${section}" item ${itemNum}: ${JSON.stringify(text)}`);
    }
    if (!right) fail(label, line, `answer explanation part is empty in "${section}" item ${itemNum}`);
    return {
      answer: cleanAnswerText(leftParts[0]),
      alternatives: leftParts.map(cleanAnswerText),
      pinyin: undefined,
      spanish: undefined,
    };
  }

  const parts = text.split(' / ').map((part) => part.trim());
  const hanziIndex = parts.findIndex((part) => hasHan(part));
  if (hanziIndex < 0) {
    fail(label, line, `answer has no hanzi in "${section}" item ${itemNum}: ${JSON.stringify(text)}`);
  }
  const rawAnswer = parts[hanziIndex];
  let answer;
  let pinyin;
  let spanish;
  if (hanziIndex === 0) {
    const inline = rawAnswer.match(/^([\u3400-\u9fff]+)\s+([A-Za-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü].*)$/);
    if (inline) {
      answer = inline[1];
      pinyin = inline[2].trim();
      if (parts.length >= 2) spanish = parts[1];
    } else {
      answer = rawAnswer;
      if (parts.length >= 2 && !hasHan(parts[1])) pinyin = parts[1];
      if (parts.length >= 3 && !hasHan(parts[2])) spanish = parts[2];
    }
  } else {
    // 拼音 / hanzi / 拼音 / Spanish (used by the pronunciation pairs).
    answer = rawAnswer;
  }
  return {
    answer: cleanAnswerText(answer),
    alternatives: [cleanAnswerText(answer)],
    pinyin: pinyin ? pinyin.trim() : undefined,
    spanish: spanish ? spanish.trim() : undefined,
  };
}

function parseAnswers(lines, group, label) {
  const entries = [];
  let current = null;
  for (let i = group.startIdx; i < group.endIdx; i += 1) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('>')) continue;
    const top = raw.match(/^(\d+)\.\s*(.*)$/);
    if (top) {
      if (current) entries.push(current);
      current = {
        num: Number(top[1]),
        headText: top[2].trim(),
        line: i + 1,
        subLines: [],
      };
      continue;
    }
    const sub = raw.match(/^\s+-\s*(.*)$/);
    if (sub) {
      if (!current) fail(label, i + 1, `answer bullet before any numbered item: ${JSON.stringify(trimmed)}`);
      current.subLines.push({ text: sub[1].trim(), line: i + 1 });
      continue;
    }
    fail(label, i + 1, `unparseable line in 答案 Answers: ${JSON.stringify(trimmed)}`);
  }
  if (current) entries.push(current);

  const results = new Map();
  for (const entry of entries) {
    if (results.has(entry.num)) {
      fail(label, entry.line, `duplicate answer item number ${entry.num}`);
    }
    const headMatch = parseAnswerLabel(entry.headText);
    if (!headMatch) {
      fail(
        label,
        entry.line,
        `unparseable answer entry ${entry.num}: expected "**答案...:** ..."`,
      );
    }
    const answerSegments = [];
    const mainRest = headMatch[1].trim();
    if (mainRest) answerSegments.push({ text: mainRest, line: entry.line });
    const explanationParts = [];
    let explicitPinyin;
    let explicitSpanish;
    const rawParts = [entry.headText];
    for (const sub of entry.subLines) {
      const text = sub.text.trim();
      if (!text) continue;
      rawParts.push(text);
      const answerMatch = text.match(/^\*\*答案[^*]*\*\*:?\s*(.*)$/);
      if (answerMatch) {
        answerSegments.push({ text: answerMatch[1].trim(), line: sub.line });
        continue;
      }
      const justificationMatch = text.match(/^\*\*Justificación[^*]*\*\*:?\s*(.*)$/);
      if (justificationMatch) {
        explanationParts.push(justificationMatch[1].trim());
        continue;
      }
      const pinyinMatch = text.match(/^拼音[:：]\s*(.*)$/);
      if (pinyinMatch) {
        explicitPinyin = pinyinMatch[1].trim();
        continue;
      }
      const spanishMatch = text.match(/^Traducción[:：]\s*(.*)$/);
      if (spanishMatch) {
        explicitSpanish = spanishMatch[1].trim();
        continue;
      }
      // Plain sub-bullet is another answer segment (pronunciation pairs).
      answerSegments.push({ text, line: sub.line });
    }
    if (answerSegments.length === 0) {
      fail(label, entry.line, `answer item ${entry.num} has no answer text`);
    }
    if (answerSegments.some((segment) => !segment.text.trim())) {
      fail(label, entry.line, `answer item ${entry.num} has an empty answer`);
    }

    const sectionTitle = `extension`;
    const parsedSegments = answerSegments.map((segment) => parseAnswerSegment(segment, label, sectionTitle, entry.num));
    const canonical = parsedSegments[0].answer;
    if (!canonical) fail(label, entry.line, `answer item ${entry.num} produced an empty answer`);
    const accepted = new Set();
    for (const parsed of parsedSegments) {
      for (const candidate of [parsed.answer, ...(parsed.alternatives ?? [])]) {
        if (!candidate) continue;
        accepted.add(candidate);
        const normalized = normalizeAnswer(candidate);
        if (normalized) accepted.add(normalized);
      }
    }
    if (accepted.size === 0) fail(label, entry.line, `answer item ${entry.num} has an empty accepted list`);

    const rawText = rawParts.join('\n');
    let spotCheck = 'verified';
    if (/unverified/i.test(rawText)) spotCheck = 'unverified';
    else if (/verified/i.test(rawText)) spotCheck = 'verified';

    const explanation = explanationParts
      .join('\n')
      .replace(/\*\*/g, '')
      .trim();

    results.set(entry.num, {
      num: entry.num,
      line: entry.line,
      answer: canonical,
      accepted: [...accepted],
      answerPinyin: parsedSegments[0].pinyin ?? explicitPinyin,
      answerSpanish: parsedSegments[0].spanish ?? explicitSpanish,
      explanation: explanation || undefined,
      spotCheck,
    });
  }
  if (results.size === 0) fail(label, group.line, '答案 Answers has no answer items');
  return results;
}

function tokenizePrintedTokens(prompt, label, line, section, itemNum) {
  const withoutNote = prompt.replace(/\s*（注意[:：][^）]*）\s*$/u, '').trim();
  if (!withoutNote) {
    fail(label, line, `cannot recover printed tokens for "${section}" item ${itemNum}`);
  }
  const tokens = withoutNote.split(/\u3000+/).map((token) => token.trim());
  if (tokens.length === 0 || tokens.some((token) => token.length === 0)) {
    fail(label, line, `cannot recover printed tokens for "${section}" item ${itemNum}: ${JSON.stringify(prompt)}`);
  }
  return tokens;
}

function parseExercisesSection(section, lines, label, number, manifestFiles, pdfOffset) {
  const groups = splitSubHeadingsChecked(
    lines,
    section.startIdx,
    section.endIdx,
    '###',
    label,
    '## 练习 Exercises',
  );
  const exerciseGroups = [];
  let answersGroup = null;
  for (const group of groups) {
    if (/^答案/.test(group.title)) {
      if (answersGroup) fail(label, group.line, 'duplicate "### 答案 Answers" section');
      answersGroup = group;
    } else {
      exerciseGroups.push(group);
    }
  }
  if (!answersGroup) fail(label, section.line, '练习 Exercises: missing "### 答案 Answers" subsection');
  if (exerciseGroups.length === 0) fail(label, section.line, '练习 Exercises has no exercises');

  const answersByExercise = new Map();
  const answerSubs = splitSubHeadingsChecked(
    lines,
    answersGroup.startIdx,
    answersGroup.endIdx,
    '####',
    label,
    '### 答案 Answers',
  );
  if (answerSubs.length === 0) fail(label, answersGroup.line, '答案 Answers has no per-exercise parts');
  for (const sub of answerSubs) {
    const match = sub.title.match(/^(\d+)\s+(.*?)\s+—\s+答案\s*$/);
    if (!match) fail(label, sub.line, `unparseable answer heading: ${JSON.stringify(sub.title)}`);
    const num = Number(match[1]);
    if (answersByExercise.has(num)) fail(label, sub.line, `duplicate answer section for exercise ${num}`);
    answersByExercise.set(num, parseAnswers(lines, sub, label));
  }

  const exercises = [];
  const exerciseSections = [];
  const seenExerciseNums = new Set();
  for (const group of exerciseGroups) {
    const heading = parseExerciseHeading(group, label, number, manifestFiles, pdfOffset);
    if (seenExerciseNums.has(heading.num)) {
      fail(label, group.line, `duplicate exercise number ${heading.num}`);
    }
    seenExerciseNums.add(heading.num);
    const { bodyItems, blockquotes } = parseExerciseBody(lines, group, label, heading.section);
    const blockquotePrompts = buildBlockquotePrompts(blockquotes, label);
    const answers = answersByExercise.get(heading.num);
    if (!answers) {
      fail(label, group.line, `missing answer section for exercise "${heading.section}"`);
    }
    const bodyNums = [...bodyItems.keys()].sort((a, b) => a - b);
    const answerNums = [...answers.keys()].sort((a, b) => a - b);
    if (bodyNums.length > 0) {
      if (
        bodyNums.length !== answerNums.length ||
        bodyNums.some((num, index) => num !== answerNums[index])
      ) {
        fail(
          label,
          group.line,
          `exercise "${heading.section}" items [${bodyNums.join(', ')}] do not match answer items [${answerNums.join(', ')}]`,
        );
      }
    } else if (answerNums.length === 0) {
      fail(label, group.line, `exercise "${heading.section}" has no items or answers`);
    }
    const itemNums = bodyNums.length > 0 ? bodyNums : answerNums;
    const hasBlank = [...bodyItems.values()].some((item) => /_{2,}/.test(item.text));
    let type;
    if (heading.zh.includes('组句') || /make sentences/i.test(heading.en)) type = 'sentence-build';
    else if (hasBlank) type = 'typed-fill';
    else type = 'checklist';

    const itemSourcePage = heading.bookRange?.[0];
    if (itemSourcePage === undefined) {
      fail(label, group.line, `exercise "${heading.section}" has no book page for item sourcePage`);
    }
    const items = [];
    for (const itemNum of itemNums) {
      const bodyItem = bodyItems.get(itemNum);
      let prompt;
      let promptLine;
      if (bodyItem) {
        prompt = bodyItem.text.trim();
        promptLine = bodyItem.line;
      } else {
        const fallback = blockquotePrompts.get(itemNum);
        if (!fallback) {
          fail(
            label,
            group.line,
            `cannot recover printed prompt for exercise "${heading.section}" item ${itemNum}`,
          );
        }
        prompt = fallback.text;
        promptLine = fallback.line;
      }
      let tokens;
      if (type === 'sentence-build') {
        tokens = tokenizePrintedTokens(prompt, label, promptLine, heading.section, itemNum);
        prompt = tokens.join('　');
      } else if (!prompt) {
        fail(label, promptLine, `empty printed prompt for exercise "${heading.section}" item ${itemNum}`);
      }
      const answer = answers.get(itemNum);
      const item = {
        id: `ex-${number}-${heading.num}-item-${itemNum}`,
        prompt,
      };
      if (tokens) item.tokens = tokens;
      item.answer = answer.answer;
      item.accepted = answer.accepted;
      if (answer.answerPinyin) item.answerPinyin = answer.answerPinyin;
      if (answer.answerSpanish) item.answerSpanish = answer.answerSpanish;
      if (answer.explanation) item.explanation = answer.explanation;
      item.spotCheck = answer.spotCheck;
      item.sourcePage = itemSourcePage;
      items.push(item);
    }

    const exerciseOut = {
      id: `ex-${number}-${heading.num}`,
      section: heading.section,
      instruction: { zh: heading.zh, en: heading.en },
      type,
    };
    if (heading.bookRange) exerciseOut.sourcePage = heading.bookRange[0];
    exerciseOut.items = items;
    exercises.push(exerciseOut);

    const sectionOut = {
      id: `exercise-${heading.num}`,
      kind: 'exercise',
      title: heading.section,
    };
    if (heading.pages) sectionOut.sourcePages = heading.pages;
    sectionOut.itemIds = [exerciseOut.id];
    exerciseSections.push(sectionOut);
  }

  for (const [num, map] of answersByExercise) {
    if (!seenExerciseNums.has(num)) {
      const first = [...map.values()][0];
      fail(label, first?.line, `answer section ${num} has no matching exercise`);
    }
  }
  return { exercises, sections: exerciseSections };
}

// ---------------------------------------------------------------------------
// 待核对 Spot-check checklist
// ---------------------------------------------------------------------------

function parseChecklistSection(section, lines, label) {
  let count = 0;
  for (let i = section.startIdx; i < section.endIdx; i += 1) {
    const text = lines[i].trim();
    if (!text) continue;
    if (/^###\s+/.test(text)) continue;
    if (/^- \[[ xX]\]\s+/.test(text)) {
      count += 1;
      continue;
    }
    if (/^- /.test(text)) continue;
    fail(label, i + 1, `unparseable line in "待核对 Spot-check status": ${JSON.stringify(text)}`);
  }
  if (count === 0) fail(label, section.line, '"待核对 Spot-check status" has no checklist items');
  return count;
}

// ---------------------------------------------------------------------------
// Conversion orchestration
// ---------------------------------------------------------------------------

function loadManifest(label) {
  let raw;
  try {
    raw = readFileSync(manifestPath, 'utf8');
  } catch (error) {
    fail(label, null, `cannot read content/audio/manifest.json: ${error.message}`);
  }
  let manifest;
  try {
    manifest = JSON.parse(raw);
  } catch (error) {
    fail(label, null, `invalid JSON in content/audio/manifest.json: ${error.message}`);
  }
  if (!Array.isArray(manifest.files)) {
    fail(label, null, 'content/audio/manifest.json has no files array');
  }
  const map = new Map();
  for (const entry of manifest.files) {
    if (typeof entry?.file === 'string' && typeof entry?.driveId === 'string') {
      map.set(entry.file, entry);
    }
  }
  return map;
}

function convertLessonMarkdown(text, label) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const manifestFiles = loadManifest(label);
  const sections = splitLevel2Sections(lines);

  // H1 lesson title.
  const h1Idx = lines.findIndex((line) => /^#\s+/.test(line));
  if (h1Idx < 0) fail(label, null, 'missing lesson title "# <title>"');
  const h1Title = lines[h1Idx].replace(/^#\s+/, '').trim();
  if (!h1Title) fail(label, h1Idx + 1, 'lesson title is empty');
  const titleMatch = h1Title.match(/^第(.+?)课\s+(.+)$/);
  if (!titleMatch) {
    fail(label, h1Idx + 1, `cannot parse lesson title ${JSON.stringify(h1Title)} as "第N课 <title>"`);
  }
  const subtitle = titleMatch[2].trim();

  // Metadata table.
  const metaFields = parseMetadataTable(lines, label);
  const metaHeaderLine = lines.findIndex((line) => /^\|\s*Field\s*\|\s*Value\s*\|\s*$/.test(line.trim())) + 1;
  const numberEntry = getMetaField(metaFields, 'Lesson number', label, metaHeaderLine);
  const numberMatch = numberEntry.value.match(/^(\d+)$/);
  if (!numberMatch) fail(label, numberEntry.line, `cannot parse lesson number ${JSON.stringify(numberEntry.value)}`);
  const number = Number(numberMatch[1]);

  const bookVolumeEntry = getMetaField(metaFields, 'Book and volume', label, metaHeaderLine);
  const volumeParts = bookVolumeEntry.value.split(/\s+\/\s+/).map((part) => part.trim());
  if (volumeParts.length !== 2) {
    fail(label, bookVolumeEntry.line, `cannot split "Book and volume" into Chinese / English: ${JSON.stringify(bookVolumeEntry.value)}`);
  }
  const zhBookVolume = volumeParts[0].match(/^(.*?)(第[一二三四五六七八九十]+册\s*[上下]?)$/);
  const enBookVolume = volumeParts[1].match(/^(.*?)\s+(Book\s+\d+[AB]?)$/i);
  if (!zhBookVolume || !enBookVolume) {
    fail(label, bookVolumeEntry.line, `cannot split book and volume in ${JSON.stringify(bookVolumeEntry.value)}`);
  }
  const book = `${zhBookVolume[1].trim()} / ${enBookVolume[1].trim()}`;
  const volume = `${zhBookVolume[2].trim()} / ${enBookVolume[2].trim()}`;
  const edition = getMetaField(metaFields, 'Edition', label, metaHeaderLine).value.trim();
  if (!edition) fail(label, getMetaField(metaFields, 'Edition', label, metaHeaderLine).line, 'Edition is empty');

  const pdfEntry = getMetaField(metaFields, 'PDF page range', label, metaHeaderLine);
  const bookPageEntry = getMetaField(metaFields, 'Book page range', label, metaHeaderLine);
  const pdfPageRange = parsePageRange(pdfEntry.value, label, pdfEntry.line, 'PDF');
  const bookPageRange = parsePageRange(bookPageEntry.value, label, bookPageEntry.line, 'book');
  const pdfOffset = pdfPageRange[0] - bookPageRange[0];

  const audioEntry = getMetaField(metaFields, 'Audio files mapped to sections', label, metaHeaderLine);
  const audioMappings = parseAudioMappings(audioEntry.value, label, audioEntry.line, manifestFiles);
  const audio = audioMappings.map((mapping) => ({
    driveId: mapping.driveId,
    file: mapping.file,
    sections: [mapping.section],
  }));
  const audioBySection = new Map();
  const audioMappingBySection = new Map();
  for (const mapping of audioMappings) {
    audioBySection.set(mapping.section, mapping.file);
    audioMappingBySection.set(mapping.section, mapping);
  }

  let sectionPagesMap = new Map();
  for (let i = 0; i < lines.length; i += 1) {
    if (/^Section pages on the scan/i.test(lines[i].trim())) {
      let paragraph = lines[i].trim();
      for (let j = i + 1; j < lines.length; j += 1) {
        const next = lines[j].trim();
        if (!next || next.startsWith('#')) break;
        paragraph += ` ${next}`;
      }
      sectionPagesMap = parseSectionPagesLine(paragraph, label, i + 1);
      break;
    }
  }

  const textSectionGroup = requireSection(sections, '课文', '课文 Text', label);
  const vocabSectionGroup = requireSection(sections, '生词', '生词 New words', label);
  const languageSectionGroup = requireSection(sections, '语言点', '语言点 Language points', label);
  const readingSectionGroup = requireSection(sections, '朗读', '朗读 Reading aloud', label);
  const exercisesSectionGroup = requireSection(sections, '练习', '练习 Exercises', label);
  const checklistSectionGroup = requireSection(sections, '待核对', '待核对 Spot-check status', label);

  const textParsed = parseTextSection(
    textSectionGroup,
    lines,
    label,
    number,
    audioBySection,
    audioMappingBySection,
    sectionPagesMap,
    pdfOffset,
  );

  // Lesson title pinyin: explicit "Title pinyin" metadata row, else derive from the
  // 课文 line matching the title subtitle.
  const titlePinyinEntry = [...metaFields]
    .map(([name, entry]) => ({ name, ...entry }))
    .find((entry) => /^title\s+pinyin$/i.test(entry.name)) ?? null;
  let subtitlePinyin;
  if (titlePinyinEntry) {
    subtitlePinyin = titlePinyinEntry.value.trim();
    if (!subtitlePinyin) {
      fail(label, titlePinyinEntry.line, `metadata row "${titlePinyinEntry.name}" is empty`);
    }
  } else {
    const subtitleLine = textParsed.text.find(
      (line) => line.hanzi.replace(/[。？！?!]+$/u, '') === subtitle,
    );
    if (!subtitleLine?.pinyin) {
      fail(
        label,
        h1Idx + 1,
        `cannot derive lesson title pinyin: no 课文 line with pinyin matches title subtitle ${JSON.stringify(subtitle)}`,
      );
    }
    subtitlePinyin = subtitleLine.pinyin.replace(/[。？！?!]+$/u, '').trim();
  }
  const lessonPinyin = `Dì ${pinyinNumber(number)} kè ${subtitlePinyin}`;

  const vocabParsed = parseVocabSection(
    vocabSectionGroup,
    lines,
    label,
    number,
    sectionPagesMap,
    audioBySection,
    manifestFiles,
    pdfOffset,
  );
  const languageParsed = parseLanguagePointsSection(
    languageSectionGroup,
    lines,
    label,
    number,
    sectionPagesMap,
    pdfOffset,
  );
  const readingParsed = parseReadingSection(
    readingSectionGroup,
    lines,
    label,
    number,
    sectionPagesMap,
    manifestFiles,
  );
  const exercisesParsed = parseExercisesSection(
    exercisesSectionGroup,
    lines,
    label,
    number,
    manifestFiles,
    pdfOffset,
  );
  parseChecklistSection(checklistSectionGroup, lines, label);

  return {
    id: `lesson-${number}`,
    number,
    title: h1Title,
    pinyin: lessonPinyin,
    book,
    volume,
    edition,
    sourcePages: {
      pdf: pdfPageRange,
      book: bookPageRange,
    },
    cardRules: { version: 1 },
    audio,
    sections: [
      ...textParsed.sections,
      vocabParsed.section,
      ...languageParsed.sections,
      readingParsed.section,
      ...exercisesParsed.sections,
    ],
    text: textParsed.text,
    vocab: vocabParsed.vocab,
    sentences: readingParsed.sentences,
    languagePoints: languageParsed.languagePoints,
    exercises: exercisesParsed.exercises,
  };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  let input = null;
  let out = null;
  let stdout = false;
  let help = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--stdout') {
      stdout = true;
    } else if (arg === '--out') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) throw new Error('--out requires a path');
      out = next;
      i += 1;
    } else if (arg.startsWith('--')) {
      throw new Error(`unknown argument: ${arg}`);
    } else if (input === null) {
      input = arg;
    } else {
      throw new Error(`unexpected extra argument: ${arg}`);
    }
  }
  if (help) return { help };
  if (!input) throw new Error('missing input markdown path');
  if (out && stdout) throw new Error('--out and --stdout cannot be used together');
  if (!out && !stdout) {
    const dir = path.dirname(input);
    const base = path.basename(input, path.extname(input));
    out = path.join(dir, `${base}.json`);
  }
  return { input, out, stdout };
}

function validateJsonText(jsonText, label) {
  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'fuxi-md2json-validate-'));
  try {
    const tmpFile = path.join(tmpDir, 'lesson.json');
    writeFileSync(tmpFile, jsonText);
    const result = spawnSync(process.execPath, [validatorPath, '--file', tmpFile], {
      cwd: repoRoot,
      encoding: 'utf8',
    });
    if (result.status !== 0) {
      const detail = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
      fail(label, null, `produced JSON failed validation:\n${detail}`);
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(String(error.message ?? error));
    console.error(USAGE);
    process.exit(1);
  }
  if (args.help) {
    console.log(USAGE);
    process.exit(0);
  }

  let markdown;
  try {
    markdown = readFileSync(args.input, 'utf8');
  } catch (error) {
    const reason = error?.code === 'ENOENT' ? 'file not found' : String(error?.message ?? error);
    console.error(`${args.input}: ${reason}`);
    process.exit(1);
  }

  let lesson;
  try {
    lesson = convertLessonMarkdown(markdown, args.input);
  } catch (error) {
    console.error(String(error.message ?? error));
    process.exit(1);
  }

  const jsonText = `${JSON.stringify(lesson, null, 2)}\n`;
  try {
    validateJsonText(jsonText, args.input);
  } catch (error) {
    console.error(String(error.message ?? error));
    process.exit(1);
  }

  if (args.stdout) {
    process.stdout.write(jsonText);
    process.exit(0);
  }
  writeFileSync(args.out, jsonText);
  console.log(`wrote ${args.out} (${Buffer.byteLength(jsonText, 'utf8')} bytes)`);
  process.exit(0);
}

main();
