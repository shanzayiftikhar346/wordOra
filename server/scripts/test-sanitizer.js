// Run with:  npm run test:sanitizer     (no server or database needed)
import { sanitizeContent } from '../src/utils/sanitize.js';
import { FORMATTED_HTML, HARMFUL_HTML, keptChecks, removedChecks } from './sampleDocument.js';

let failed = 0;

function show(title, checks) {
  console.log(`\n${title}`);
  for (const [name, ok] of checks) {
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}`);
    if (!ok) failed += 1;
  }
}

const formatted = sanitizeContent(FORMATTED_HTML);
const harmful = sanitizeContent(HARMFUL_HTML);

show('1. A formatted document keeps everything Quill writes', keptChecks(formatted));
show('2. Harmful HTML is removed', removedChecks(harmful));
show('3. Cleaning twice gives the same result (repeated saves change nothing)', [
  ['formatted document', sanitizeContent(formatted) === formatted],
  ['harmful document', sanitizeContent(harmful) === harmful],
]);
show('4. Edge cases', [
  ['empty text gives empty text', sanitizeContent('') === ''],
  ['a number gives empty text', sanitizeContent(5) === ''],
  ['plain text stays', sanitizeContent('Hello') === 'Hello'],
]);

if (failed > 0) {
  console.log(`\n${failed} check(s) FAILED. Output of the formatted document:\n`);
  console.log(formatted);
  console.log('\nOutput of the harmful document:\n');
  console.log(harmful);
  process.exit(1);
}

console.log('\nAll checks passed.');
