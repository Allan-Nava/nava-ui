#!/usr/bin/env node
// Writes the sizes of the main dist/ files in README.md: the table between the "sizes" markers
// and the size of the script in the first list. Run by scripts/build.sh; CI fails when the
// README it leaves behind is not the committed one.
//
// The gzipped size changes by a few bytes with the zlib of each Node version, so a gzipped
// figure already in the table stays when it is within 0.1 KB of the new one: otherwise two
// machines would keep rewriting each other's table.

import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const FILES = [
  'nava-ui.css', 'nava-ui.min.css', 'nava-ui.components.css', 'nava-ui.components.min.css',
  'nava-ui.motion.css', 'nava-ui.motion.min.css', 'nava-ui.js', 'nava-ui.min.js',
];
const readme = new URL('../README.md', import.meta.url);
const before = readFileSync(readme, 'utf8');
const kb = (bytes) => (bytes / 1000).toFixed(1);

function replaceOnce(text, pattern, value, what) {
  if (!pattern.test(text)) throw new Error(`README.md: ${what} not found`);
  return text.replace(pattern, () => value);
}

const rows = FILES.map((file) => {
  const bytes = readFileSync(new URL(`../dist/${file}`, import.meta.url));
  let zipped = kb(gzipSync(bytes, { level: 9 }).length);
  const written = before.match(new RegExp(`\\| \`dist/${file.replaceAll('.', '\\.')}\` \\| [\\d.]+ KB \\| ([\\d.]+) KB \\|`))?.[1];
  if (written && Math.abs(written - zipped) < 0.11) zipped = written;
  return `| \`dist/${file}\` | ${kb(bytes.length)} KB | ${zipped} KB |`;
});
const table = `<!-- sizes:start -->\n| File | Size | Gzipped |\n|---|---|---|\n${rows.join('\n')}\n<!-- sizes:end -->`;
const script = kb(readFileSync(new URL('../dist/nava-ui.min.js', import.meta.url)).length);

let after = replaceOnce(before, /<!-- sizes:start -->[\s\S]*?<!-- sizes:end -->/, table, 'the size table');
after = replaceOnce(after, /one optional script of [\d.]+ KB minified/, `one optional script of ${script} KB minified`, 'the size of the script');
if (after !== before) {
  writeFileSync(readme, after);
  console.log('README.md: sizes updated');
}
