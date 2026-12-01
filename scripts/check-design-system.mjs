import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { error, log } from 'node:console';
import process from 'node:process';

const sourceRoot = resolve(process.cwd(), 'src');
const violations = [];

async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      await visit(path);
      continue;
    }

    if (!/\.(tsx|css)$/.test(entry.name)) {
      continue;
    }

    const source = await readFile(path, 'utf8');
    const checks =
      entry.name === 'styles.css'
        ? [
            [/\b(?:box|text)-shadow\s*:/i, 'shadows are not allowed'],
            [
              /\b(?:linear|radial|conic)-gradient\s*\(/i,
              'gradients are not allowed',
            ],
          ]
        : [
            [
              /#(?:[0-9a-f]{3,8})\b/i,
              'use design tokens instead of raw hex colors',
            ],
            [/\bshadow(?:-[\w/-]+)?\b/i, 'shadows are not allowed'],
            [
              /\b(?:bg-)?(?:linear|radial|conic)-gradient\b/i,
              'gradients are not allowed',
            ],
          ];

    for (const [pattern, message] of checks) {
      if (pattern.test(source)) {
        violations.push(`${path}: ${message}`);
      }
    }
  }
}

await visit(sourceRoot);

if (violations.length) {
  error(violations.join('\n'));
  process.exitCode = 1;
} else {
  log('Design token check passed.');
}
