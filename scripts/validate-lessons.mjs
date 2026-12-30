#!/usr/bin/env node
// Zero-dependency lesson JSON validator for fuxi-yuxi (Node 24, ESM).
// Validates against content/schema/lesson.schema.json using a small interpreter
// for the JSON Schema 2020-12 keywords that the schema uses, then applies the
// runtime rules JSON Schema cannot express (see scripts/README.md).

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const schemaPath = path.join(repoRoot, 'content', 'schema', 'lesson.schema.json');
const lessonsDir = path.join(repoRoot, 'content', 'lessons');

const USAGE = `Usage: node scripts/validate-lessons.mjs [--file <path>]

With no --file, validates every content/lessons/*.json (sorted by path).
Exit code 0 when every file is valid, 1 when any file is invalid.`;

function joinPath(base, key) {
  return base ? `${base}.${key}` : key;
}

function valueType(value) {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

function matchesType(value, type) {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'array':
      return Array.isArray(value);
    case 'object':
      return value !== null && typeof value === 'object' && !Array.isArray(value);
    case 'null':
      return value === null;
    default:
      throw new Error(`unsupported schema type: ${type}`);
  }
}

function resolveSchema(schema, root) {
  let current = schema;
  const seen = new Set();
  while (current && typeof current === 'object' && typeof current.$ref === 'string') {
    if (seen.has(current.$ref)) throw new Error(`circular $ref: ${current.$ref}`);
    seen.add(current.$ref);
    if (!current.$ref.startsWith('#/')) throw new Error(`unsupported $ref: ${current.$ref}`);
    let target = root;
    for (const part of current.$ref.slice(2).split('/')) {
      target = target?.[part];
    }
    if (!target) throw new Error(`unresolvable $ref: ${current.$ref}`);
    current = target;
  }
  return current;
}

function describeExpected(schema, root) {
  const resolved = resolveSchema(schema, root);
  if (!resolved || typeof resolved !== 'object') return 'value';
  if (Array.isArray(resolved.enum)) {
    return `one of ${resolved.enum.map((v) => JSON.stringify(v)).join(', ')}`;
  }
  if (typeof resolved.type === 'string') return resolved.type;
  if (Array.isArray(resolved.type)) return resolved.type.join(' | ');
  if (resolved.properties || resolved.required) return 'object';
  if (resolved.prefixItems || resolved.items) return 'array';
  return 'value';
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function validateNode(schema, data, pathStr, root, errors) {
  const resolved = resolveSchema(schema, root);
  if (!resolved || typeof resolved !== 'object') return;

  if (resolved.type !== undefined) {
    const types = Array.isArray(resolved.type) ? resolved.type : [resolved.type];
    if (!types.some((type) => matchesType(data, type))) {
      errors.push({
        path: pathStr || '$',
        message: `expected ${types.join(' | ')}, got ${valueType(data)}`,
      });
      return;
    }
  }

  if (Array.isArray(resolved.enum)) {
    if (!resolved.enum.some((candidate) => deepEqual(candidate, data))) {
      errors.push({
        path: pathStr || '$',
        message: `expected one of ${resolved.enum.map((v) => JSON.stringify(v)).join(', ')}, got ${JSON.stringify(data)}`,
      });
    }
  }

  if (Object.prototype.hasOwnProperty.call(resolved, 'const')) {
    if (!deepEqual(resolved.const, data)) {
      errors.push({
        path: pathStr || '$',
        message: `expected ${JSON.stringify(resolved.const)}, got ${JSON.stringify(data)}`,
      });
    }
  }

  if (typeof data === 'string') {
    if (typeof resolved.minLength === 'number' && data.length < resolved.minLength) {
      errors.push({
        path: pathStr || '$',
        message: `expected at least ${resolved.minLength} character(s), got ${data.length}`,
      });
    }
    if (typeof resolved.maxLength === 'number' && data.length > resolved.maxLength) {
      errors.push({
        path: pathStr || '$',
        message: `expected at most ${resolved.maxLength} character(s), got ${data.length}`,
      });
    }
    if (typeof resolved.pattern === 'string') {
      const pattern = new RegExp(resolved.pattern);
      if (!pattern.test(data)) {
        errors.push({
          path: pathStr || '$',
          message: `does not match pattern ${resolved.pattern}`,
        });
      }
    }
  }

  if (typeof data === 'number') {
    if (typeof resolved.minimum === 'number' && data < resolved.minimum) {
      errors.push({
        path: pathStr || '$',
        message: `expected >= ${resolved.minimum}, got ${data}`,
      });
    }
    if (typeof resolved.maximum === 'number' && data > resolved.maximum) {
      errors.push({
        path: pathStr || '$',
        message: `expected <= ${resolved.maximum}, got ${data}`,
      });
    }
  }

  if (Array.isArray(data)) {
    if (typeof resolved.minItems === 'number' && data.length < resolved.minItems) {
      errors.push({
        path: pathStr || '$',
        message: `expected at least ${resolved.minItems} item(s), got ${data.length}`,
      });
    }
    if (typeof resolved.maxItems === 'number' && data.length > resolved.maxItems) {
      errors.push({
        path: pathStr || '$',
        message: `expected at most ${resolved.maxItems} item(s), got ${data.length}`,
      });
    }
    if (Array.isArray(resolved.prefixItems)) {
      const count = Math.min(resolved.prefixItems.length, data.length);
      for (let index = 0; index < count; index += 1) {
        validateNode(resolved.prefixItems[index], data[index], `${pathStr}[${index}]`, root, errors);
      }
    }
    if (resolved.items && typeof resolved.items === 'object' && !Array.isArray(resolved.items)) {
      const start = Array.isArray(resolved.prefixItems) ? resolved.prefixItems.length : 0;
      for (let index = start; index < data.length; index += 1) {
        validateNode(resolved.items, data[index], `${pathStr}[${index}]`, root, errors);
      }
    }
  }

  if (data !== null && typeof data === 'object' && !Array.isArray(data)) {
    const properties = resolved.properties ?? {};
    if (Array.isArray(resolved.required)) {
      for (const key of resolved.required) {
        if (!Object.prototype.hasOwnProperty.call(data, key)) {
          const propertySchema = properties[key];
          errors.push({
            path: joinPath(pathStr, key),
            message: propertySchema
              ? `expected ${describeExpected(propertySchema, root)}, got undefined`
              : 'missing required property',
          });
        }
      }
    }
    for (const [key, propertySchema] of Object.entries(properties)) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        validateNode(propertySchema, data[key], joinPath(pathStr, key), root, errors);
      }
    }
    if (resolved.additionalProperties === false) {
      for (const key of Object.keys(data)) {
        if (!Object.prototype.hasOwnProperty.call(properties, key)) {
          errors.push({
            path: joinPath(pathStr, key),
            message: 'unexpected property',
          });
        }
      }
    }
  }

  if (resolved.if) {
    const probe = [];
    validateNode(resolved.if, data, pathStr, root, probe);
    if (probe.length === 0 && resolved.then) {
      validateNode(resolved.then, data, pathStr, root, errors);
    }
  }
}

function checkPageRange(value, pathStr, errors) {
  if (Array.isArray(value) && value.length === 2 && Number.isInteger(value[0]) && Number.isInteger(value[1])) {
    if (value[0] > value[1]) {
      errors.push({
        path: pathStr,
        message: `page range [${value[0]}, ${value[1]}] must have start <= end`,
      });
    }
  }
}

function runtimeChecks(lesson) {
  const errors = [];

  // Page range ordering (JSON Schema cannot compare the two numbers).
  if (lesson.sourcePages) {
    checkPageRange(lesson.sourcePages.pdf, 'sourcePages.pdf', errors);
    checkPageRange(lesson.sourcePages.book, 'sourcePages.book', errors);
  }
  if (Array.isArray(lesson.sections)) {
    lesson.sections.forEach((section, index) => {
      if (section?.sourcePages) {
        checkPageRange(section.sourcePages.pdf, `sections[${index}].sourcePages.pdf`, errors);
        checkPageRange(section.sourcePages.book, `sections[${index}].sourcePages.book`, errors);
      }
    });
  }

  // Unique ids across every id-bearing record in the lesson.
  const seenIds = new Map();
  const claimId = (value, pathStr) => {
    if (typeof value !== 'string') return;
    if (seenIds.has(value)) {
      errors.push({
        path: pathStr,
        message: `duplicate id ${JSON.stringify(value)} (first used at ${seenIds.get(value)})`,
      });
    } else {
      seenIds.set(value, pathStr);
    }
  };
  const claimList = (list, base) => {
    if (!Array.isArray(list)) return;
    list.forEach((entry, index) => claimId(entry?.id, `${base}[${index}].id`));
  };
  claimList(lesson.sections, 'sections');
  claimList(lesson.vocab, 'vocab');
  claimList(lesson.sentences, 'sentences');
  claimList(lesson.text, 'text');
  claimList(lesson.languagePoints, 'languagePoints');
  claimList(lesson.exercises, 'exercises');
  if (Array.isArray(lesson.exercises)) {
    lesson.exercises.forEach((exercise, index) => {
      claimList(exercise?.items, `exercises[${index}].items`);
    });
  }

  // Every sentence, exercise item and sentence/text token must carry a sourcePage.
  const requireSourcePage = (entry, pathStr) => {
    if (!entry || !Number.isInteger(entry.sourcePage) || entry.sourcePage < 1) {
      errors.push({
        path: joinPath(pathStr, 'sourcePage'),
        message: 'sourcePage is required (positive integer book page)',
      });
    }
  };
  if (Array.isArray(lesson.sentences)) {
    lesson.sentences.forEach((sentence, index) => {
      requireSourcePage(sentence, `sentences[${index}]`);
      if (Array.isArray(sentence?.tokens)) {
        sentence.tokens.forEach((token, tokenIndex) => {
          requireSourcePage(token, `sentences[${index}].tokens[${tokenIndex}]`);
        });
      }
    });
  }
  if (Array.isArray(lesson.text)) {
    lesson.text.forEach((line, index) => {
      if (Array.isArray(line?.tokens)) {
        line.tokens.forEach((token, tokenIndex) => {
          requireSourcePage(token, `text[${index}].tokens[${tokenIndex}]`);
        });
      }
    });
  }
  if (Array.isArray(lesson.exercises)) {
    lesson.exercises.forEach((exercise, index) => {
      if (Array.isArray(exercise?.items)) {
        exercise.items.forEach((item, itemIndex) => {
          requireSourcePage(item, `exercises[${index}].items[${itemIndex}]`);
        });
      }
    });
  }

  // Every non-null audioRef must name a file declared in audio[].
  const declaredAudioFiles = new Set(
    (Array.isArray(lesson.audio) ? lesson.audio : [])
      .map((entry) => entry?.file)
      .filter((file) => typeof file === 'string'),
  );
  const checkAudioRef = (ref, pathStr) => {
    if (typeof ref !== 'string') return;
    const file = ref.split('#')[0];
    if (!declaredAudioFiles.has(file)) {
      errors.push({
        path: pathStr,
        message: `audio file ${JSON.stringify(file)} is not declared in audio[]`,
      });
    }
  };
  for (const [base, key] of [
    ['vocab', 'audioRef'],
    ['sentences', 'audioRef'],
    ['text', 'audioRef'],
  ]) {
    const list = lesson[base];
    if (!Array.isArray(list)) continue;
    list.forEach((entry, index) => checkAudioRef(entry?.[key], `${base}[${index}].${key}`));
  }

  return errors;
}

function sortErrors(errors) {
  return [...errors].sort((a, b) => {
    if (a.path !== b.path) return a.path < b.path ? -1 : 1;
    if (a.message !== b.message) return a.message < b.message ? -1 : 1;
    return 0;
  });
}

function validateLesson(lesson, schema) {
  const errors = [];
  validateNode(schema, lesson, '', schema, errors);
  if (errors.length === 0) {
    errors.push(...runtimeChecks(lesson));
  }
  return sortErrors(errors);
}

function readJsonFile(filePath, displayPath) {
  let text;
  try {
    text = readFileSync(filePath, 'utf8');
  } catch (error) {
    const reason = error?.code === 'ENOENT' ? 'file not found' : String(error?.message ?? error);
    return { ok: false, errors: [{ path: displayPath, message: reason.replace(/\s+/g, ' ') }] };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    const reason = String(error?.message ?? error).replace(/\s+/g, ' ');
    return { ok: false, errors: [{ path: displayPath, message: `invalid JSON: ${reason}` }] };
  }
}

function parseArgs(argv) {
  let file = null;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--file') {
      const next = argv[index + 1];
      if (!next || next.startsWith('--')) {
        throw new Error('--file requires a path');
      }
      file = next;
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      return { file: null, help: true };
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return { file, help: false };
}

function listLessonFiles() {
  let names;
  try {
    names = readdirSync(lessonsDir);
  } catch (error) {
    if (error?.code === 'ENOENT') return { ok: false, names: [] };
    throw error;
  }
  return {
    ok: true,
    names: names.filter((name) => name.endsWith('.json')).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
  };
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

  let schema;
  try {
    schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  } catch (error) {
    console.error(`cannot load schema ${path.relative(repoRoot, schemaPath)}: ${error.message}`);
    process.exit(1);
  }

  let targets;
  if (args.file) {
    targets = [{ filePath: path.resolve(process.cwd(), args.file), displayPath: args.file }];
  } else {
    const listing = listLessonFiles();
    if (!listing.ok) {
      console.error('content/lessons directory not found');
      process.exit(1);
    }
    if (listing.names.length === 0) {
      console.log('no .json files found in content/lessons/');
      process.exit(0);
    }
    targets = listing.names.map((name) => ({
      filePath: path.join(lessonsDir, name),
      displayPath: `content/lessons/${name}`,
    }));
  }

  let invalidCount = 0;
  for (const target of targets) {
    const loaded = readJsonFile(target.filePath, target.displayPath);
    const errors = loaded.ok ? validateLesson(loaded.value, schema) : sortErrors(loaded.errors);
    if (errors.length === 0) {
      console.log(`${target.displayPath}: valid (0 errors)`);
    } else {
      invalidCount += 1;
      for (const error of errors) {
        console.log(`${error.path}: ${error.message}`);
      }
      const noun = errors.length === 1 ? 'error' : 'errors';
      console.log(`${target.displayPath}: invalid (${errors.length} ${noun})`);
    }
  }

  process.exit(invalidCount > 0 ? 1 : 0);
}

main();
