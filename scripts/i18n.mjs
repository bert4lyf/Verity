import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { findTranslationIssues } from '../src/i18n/translation-validation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const localeRoot = resolve(root, 'src/i18n/locales');
const contextPath = resolve(root, 'src/i18n/context.json');
const reviewStatusPath = resolve(root, 'src/i18n/review-status.json');
const exportPath = resolve(root, 'translations/export.csv');
const namespaces = ['common', 'setup', 'wizard', 'batch', 'errors', 'sms'];
const localLanguages = ['dag', 'maw', 'gjn', 'wlx', 'dga', 'gur', 'kus', 'sld'];
const processorNamespaces = ['common', 'setup', 'wizard', 'batch', 'errors'];
const gsmBasic =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const gsmExtension = '^{}\\[~]|€\f';

function estimateSms(text) {
  let septets = 0;
  for (const character of text) {
    if (gsmBasic.includes(character)) {
      septets += 1;
    } else if (gsmExtension.includes(character)) {
      septets += 2;
    } else {
      return {
        encoding: 'UCS-2',
        segmentCount: text.length <= 70 ? 1 : Math.ceil(text.length / 67),
      };
    }
  }
  return {
    encoding: 'GSM-7',
    segmentCount: septets <= 160 ? 1 : Math.ceil(septets / 153),
  };
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function readNamespace(language, namespace) {
  const path = resolve(localeRoot, language, `${namespace}.json`);
  try {
    return await readJson(path);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return {};
    }
    throw error;
  }
}

function flattenStrings(value, prefix = '') {
  if (typeof value === 'string') {
    return prefix ? [[prefix, value]] : [];
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenStrings(child, prefix ? `${prefix}.${key}` : key),
  );
}

function setNested(target, path, value) {
  const parts = path.split('.');
  let current = target;
  for (const part of parts.slice(0, -1)) {
    if (
      !current[part] ||
      typeof current[part] !== 'object' ||
      Array.isArray(current[part])
    ) {
      current[part] = {};
    }
    current = current[part];
  }
  current[parts.at(-1)] = value;
}

function deleteNested(target, path) {
  const parts = path.split('.');
  let current = target;
  for (const part of parts.slice(0, -1)) {
    current = current?.[part];
    if (!current || typeof current !== 'object') {
      return;
    }
  }
  delete current[parts.at(-1)];
}

function contextFor(namespace, english) {
  const descriptions = {
    common: {
      where: 'Shared app pages, labels, and navigation',
      reader: 'Processor, buyer, or public passport visitor',
    },
    setup: {
      where: 'First-run language and cooperative setup',
      reader: 'Processor setting up this device',
    },
    wizard: {
      where: 'Processor batch-capture steps',
      reader: 'Processor recording a batch',
    },
    batch: {
      where: 'Processor batch detail and timeline',
      reader: 'Processor reviewing a saved batch',
    },
    errors: {
      where: 'App errors and evidence capture',
      reader: 'Processor using the app',
    },
    sms: {
      where: 'SMS enquiry and response templates',
      reader: 'Processor or buyer receiving a text message',
    },
  };
  return { ...descriptions[namespace], meaning: english };
}

async function ensureContext(englishByNamespace) {
  let context = {};
  try {
    context = await readJson(contextPath);
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      throw error;
    }
  }
  for (const [namespace, messages] of Object.entries(englishByNamespace)) {
    for (const [key, english] of flattenStrings(messages)) {
      const contextKey = `${namespace}:${key}`;
      context[contextKey] ??= contextFor(namespace, english);
    }
  }
  await writeFile(contextPath, `${JSON.stringify(context, null, 2)}\n`);
  return context;
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function parseCsvRow(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      row.push(cell);
      cell = '';
    } else if (character === '\n') {
      row.push(cell.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  if (quoted) {
    throw new Error('CSV contains an unclosed quoted field.');
  }
  if (cell || row.length) {
    row.push(cell.replace(/\r$/, ''));
    rows.push(row);
  }
  return rows;
}

async function getEnglishResources() {
  return Object.fromEntries(
    await Promise.all(
      namespaces.map(async (namespace) => [
        namespace,
        await readNamespace('en', namespace),
      ]),
    ),
  );
}

async function runExport() {
  const englishByNamespace = await getEnglishResources();
  const context = await ensureContext(englishByNamespace);
  const columns = ['key', 'namespace', 'context', 'english', 'maxLength', ...localLanguages];
  const rows = [
    '# Translation review: Fill in the language columns. Keep {{placeholders}} unchanged. Do not use the words certified or certificate. Save this UTF-8 CSV and return it for review.',
    columns.map(csvCell).join(','),
  ];

  for (const namespace of namespaces) {
    const translations = await Promise.all(
      localLanguages.map((language) => readNamespace(language, namespace)),
    );
    for (const [key, english] of flattenStrings(englishByNamespace[namespace])) {
      const note = context[`${namespace}:${key}`];
      const contextText = `Where: ${note.where}; Reader: ${note.reader}; Meaning: ${note.meaning}`;
      const maxLength = Math.ceil([...english].length * 1.4);
      const row = [
        key,
        namespace,
        contextText,
        english,
        maxLength,
        ...translations.map((translation) =>
          flattenStrings(translation).find(([candidate]) => candidate === key)?.[1] ?? '',
        ),
      ];
      rows.push(row.map(csvCell).join(','));
    }
  }
  await mkdir(dirname(exportPath), { recursive: true });
  await writeFile(exportPath, `${rows.join('\n')}\n`, 'utf8');
  process.stdout.write(
    `Exported ${rows.length - 2} translation rows to translations/export.csv.\n`,
  );
}

function validateCsvHeader(header) {
  const expected = ['key', 'namespace', 'context', 'english', 'maxLength', ...localLanguages];
  if (JSON.stringify(header) !== JSON.stringify(expected)) {
    throw new Error(`CSV header must be: ${expected.join(',')}`);
  }
}

async function runImport() {
  const csv = await readFile(exportPath, 'utf8');
  const firstLineEnd = csv.indexOf('\n');
  const firstLine = csv.slice(0, firstLineEnd).replace(/\r$/, '');
  const content = firstLine.startsWith('#')
    ? csv.slice(firstLineEnd + 1)
    : csv;
  const [header, ...rows] = parseCsvRow(content);
  validateCsvHeader(header ?? []);
  const columnIndex = Object.fromEntries(header.map((value, index) => [value, index]));
  const englishByNamespace = await getEnglishResources();
  const staged = new Map();
  const errors = [];
  let lineNumber = 2;

  for (const row of rows) {
    lineNumber += 1;
    if (row.length === 1 && !row[0]) {
      continue;
    }
    const namespace = row[columnIndex.namespace];
    const key = row[columnIndex.key];
    const english = row[columnIndex.english];
    if (!namespaces.includes(namespace) || !key || typeof english !== 'string') {
      errors.push(`CSV row ${lineNumber}: missing or unknown namespace/key/English text.`);
      continue;
    }
    const original = flattenStrings(englishByNamespace[namespace]).find(
      ([candidate]) => candidate === key,
    )?.[1];
    if (original !== english) {
      errors.push(`CSV row ${lineNumber}: English text does not match ${namespace}:${key}.`);
      continue;
    }
    for (const language of localLanguages) {
      const translated = row[columnIndex[language]] ?? '';
      if (!translated) {
        continue;
      }
      const issues = findTranslationIssues(english, translated);
      if (issues.length) {
        errors.push(`CSV row ${lineNumber} (${language}, ${namespace}:${key}): ${issues.join(', ')}.`);
      }
    }
  }

  if (errors.length) {
    throw new Error(errors.join('\n'));
  }

  for (const language of localLanguages) {
    staged.set(language, {});
    for (const namespace of namespaces) {
      staged.get(language)[namespace] = await readNamespace(language, namespace);
    }
  }
  for (const row of rows) {
    const namespace = row[columnIndex.namespace];
    const key = row[columnIndex.key];
    if (!namespaces.includes(namespace) || !key) {
      continue;
    }
    for (const language of localLanguages) {
      const translated = row[columnIndex[language]] ?? '';
      const resource = staged.get(language)[namespace];
      if (translated) {
        setNested(resource, key, translated);
      } else {
        deleteNested(resource, key);
      }
    }
  }
  await Promise.all(
    localLanguages.flatMap((language) =>
      namespaces.map(async (namespace) => {
        const path = resolve(localeRoot, language, `${namespace}.json`);
        await mkdir(dirname(path), { recursive: true });
        await writeFile(
          path,
          `${JSON.stringify(staged.get(language)[namespace], null, 2)}\n`,
          'utf8',
        );
      }),
    ),
  );
  process.stdout.write('Imported validated translations into the locale JSON files.\n');
}

async function loadAllResources(language) {
  return Object.fromEntries(
    await Promise.all(
      namespaces.map(async (namespace) => [
        namespace,
        await readNamespace(language, namespace),
      ]),
    ),
  );
}

function translationFor(resources, namespace, key) {
  return flattenStrings(resources[namespace]).find(
    ([candidate]) => candidate === key,
  )?.[1];
}

function validateResources(
  englishByNamespace,
  language,
  translatedByNamespace,
  namespacesToCheck = namespaces,
) {
  const errors = [];
  const warnings = [];
  let total = 0;
  let translatedCount = 0;

  for (const namespace of namespacesToCheck) {
    for (const [key, english] of flattenStrings(englishByNamespace[namespace])) {
      total += 1;
      const translated = translationFor(translatedByNamespace, namespace, key);
      if (translated === undefined || translated === '') {
        continue;
      }
      translatedCount += 1;
      if (language !== 'en') {
        for (const issue of findTranslationIssues(english, translated)) {
          errors.push(`${language} ${namespace}:${key}: ${issue}.`);
        }
      } else if (translated !== translated.normalize('NFC')) {
        errors.push(`en ${namespace}:${key}: not NFC-normalized.`);
      }
      if (
        [...english].length > 0 &&
        [...translated].length > [...english].length * 1.4
      ) {
        warnings.push(`${language} ${namespace}:${key}: translation exceeds 140% of English length.`);
      }
    }
  }
  return {
    coverage: total ? (translatedCount / total) * 100 : 100,
    errors,
    warnings,
  };
}

function getDigitOptions(text) {
  return [...text.matchAll(/\b[123]\b/g)].map((match) => match[0]);
}

async function runCheck() {
  const english = await getEnglishResources();
  const status = await readJson(reviewStatusPath);
  const resourcesByLanguage = Object.fromEntries(
    await Promise.all(
      ['en', ...localLanguages].map(async (language) => [
        language,
        await loadAllResources(language),
      ]),
    ),
  );
  const results = [];

  for (const language of ['en', ...localLanguages]) {
    const result = validateResources(
      english,
      language,
      resourcesByLanguage[language],
    );
    results.push({ language, ...result });
    if (
      language !== 'en' &&
      status[language] === 'reviewed' &&
      result.coverage < 100
    ) {
      result.errors.push(
        `${language}: reviewed language must have 100% key coverage.`,
      );
    }
    process.stdout.write(`${language}: ${result.coverage.toFixed(1)}% coverage\n`);
    result.warnings.forEach((warning) =>
      process.stderr.write(`Warning: ${warning}\n`),
    );
    result.errors.forEach((error) =>
      process.stderr.write(`Error: ${error}\n`),
    );
  }

  const received = translationFor(english, 'sms', 'enquiryReceived');
  const expectedDigits = getDigitOptions(received ?? '');
  for (const language of localLanguages) {
    const translated = translationFor(
      resourcesByLanguage[language],
      'sms',
      'enquiryReceived',
    );
    if (
      translated &&
      JSON.stringify(getDigitOptions(translated)) !== JSON.stringify(expectedDigits)
    ) {
      process.stderr.write(
        `Error: ${language} sms:enquiryReceived must preserve reply digits 1, 2, and 3.\n`,
      );
      results.find((result) => result.language === language)?.errors.push('Reply digits must remain 1, 2, and 3.');
    }
  }

  for (const language of ['en', ...localLanguages]) {
    const resources = resourcesByLanguage[language];
    for (const [key, englishText] of flattenStrings(english.sms)) {
      const text = translationFor(resources, 'sms', key) ?? englishText;
      const estimate = estimateSms(text);
      if (estimate.segmentCount > 1) {
        process.stderr.write(
          `Warning: ${language} sms:${key} uses ${estimate.segmentCount} ${estimate.encoding} segments.\n`,
        );
      }
    }
  }

  if (results.some((result) => result.errors.length > 0)) {
    process.exitCode = 1;
  }
}

async function runPromote(language) {
  if (!localLanguages.includes(language)) {
    throw new Error(`Unknown local language: ${language}`);
  }
  const english = await getEnglishResources();
  const translated = await loadAllResources(language);
  const result = validateResources(
    english,
    language,
    translated,
    processorNamespaces,
  );
  if (result.coverage !== 100 || result.errors.length) {
    throw new Error(
      `Cannot promote ${language}: ${result.coverage.toFixed(1)}% coverage; ${result.errors.length} validation error(s).`,
    );
  }
  const status = await readJson(reviewStatusPath);
  status[language] = 'reviewed';
  await writeFile(reviewStatusPath, `${JSON.stringify(status, null, 2)}\n`);
  process.stdout.write(`Promoted ${language} to reviewed.\n`);
}

async function main() {
  const command = process.argv[2];
  if (command === 'export') {
    await runExport();
  } else if (command === 'import') {
    await runImport();
  } else if (command === 'check') {
    await runCheck();
  } else if (command === 'promote') {
    await runPromote(process.argv[3] ?? '');
  } else {
    throw new Error('Usage: i18n.mjs <export|import|check|promote> [language]');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
    process.exitCode = 1;
  });
}
