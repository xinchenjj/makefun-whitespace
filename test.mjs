// Local tests for the Whitespace Squeezer. Run: node test.mjs
// Covers both invocation shapes, edge cases, a randomized fuzz against a
// reference implementation, and a 50 MB timing run.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const main = join(here, 'main.ts');
const tmp = mkdtempSync(join(tmpdir(), 'ws-test-'));
let passed = 0, failed = 0;

function check(name, got, want) {
  const ok = Buffer.compare(Buffer.from(got), Buffer.from(want)) === 0;
  if (ok) { passed++; } else {
    failed++;
    console.log(`FAIL ${name}\n  got  ${JSON.stringify(Buffer.from(got).toString())}\n  want ${JSON.stringify(Buffer.from(want).toString())}`);
  }
}

function runArg(input) {
  const f = join(tmp, 'case.in');
  writeFileSync(f, input);
  const r = spawnSync(process.execPath, [main, f], { maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`exit ${r.status}: ${r.stderr}`);
  if (r.stderr.length) throw new Error(`stderr not empty: ${r.stderr}`);
  return r.stdout;
}

const cases = [
  ['', ''],
  ['   ', ''],
  ['\n', '\n'],
  ['\n\n\n', '\n\n\n'],
  ['hello', 'hello'],
  ['  hello   world  ', 'hello world'],
  ['a\t\tb \t c', 'a b c'],
  ['  lead\ntrail  \n  both  sides  \n', 'lead\ntrail\nboth sides\n'],
  ['keep\n\n\nblank\nlines', 'keep\n\n\nblank\nlines'],
  ['no trailing newline   ', 'no trailing newline'],
  ['tabs\tat\tedges\t\n\tnext\t', 'tabs at edges\nnext'],
  ['  \t \n \t\nx', '\n\nx'],
  ['héllo   wörld\t☃  snow', 'héllo wörld ☃ snow'],
  ['日本語　テスト', '日本語　テスト'], // ideographic space is not space/tab: untouched
  ['a b', 'a b'],               // NBSP untouched
  ['one\r\ntwo\r\n', 'one\r\ntwo\r\n'], // CR is ordinary text, preserved as-is
  ['a  \r  b', 'a \r b'],               // spaces beside CR still squeeze
  ['  \v  ', '\v'],                     // VT preserved; spaces around it trimmed
  ['a  \v  b', 'a \v b'],               // VT preserved; spaces beside it squeeze
  ['  \f\t x \f  \n', '\f x \f\n'],     // FF preserved as ordinary text
  ['a\f\fb', 'a\f\fb'],
  ['\uFEFF  a  ', '\uFEFF a'],          // BOM preserved; following spaces squeeze
  ['  \u00A0  a \u00A0  ', '\u00A0 a \u00A0'], // NBSP preserved as ordinary text
  ['  \u2003  a', '\u2003 a'],          // Unicode em space preserved
  ['x'.repeat(100000), 'x'.repeat(100000)],
  [' '.repeat(100000) + 'y' + '\t'.repeat(100000), 'y'],
];
for (const [input, want] of cases) check(JSON.stringify(input.slice(0, 24)), runArg(input), want);

// /input -> /output shape (via env overrides for local testing).
// MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR take priority over WS_* (grader
// shape); WS_* alone still works as the fallback.
{
  const inDir = join(tmp, 'input'), outDir = join(tmp, 'output');
  mkdirSync(inDir); mkdirSync(outDir);
  writeFileSync(join(inDir, 'case42.in'), '  alpha\t beta \n\ngamma   delta');
  const bogus = join(tmp, 'does-not-exist');
  const r = spawnSync(process.execPath, [main], {
    env: {
      ...process.env,
      MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir,
      WS_INPUT_DIR: bogus, WS_OUTPUT_DIR: bogus,
    },
  });
  if (r.status !== 0) throw new Error(`dir mode exit ${r.status}: ${r.stderr}`);
  check('dir mode stdout empty', r.stdout, '');
  check('dir mode file', readFileSync(join(outDir, 'case42.out')), 'alpha beta\n\ngamma delta');

  const inDir2 = join(tmp, 'input2'), outDir2 = join(tmp, 'output2');
  mkdirSync(inDir2); mkdirSync(outDir2);
  writeFileSync(join(inDir2, 'case43.in'), '  ws   fallback\t');
  const env2 = { ...process.env, WS_INPUT_DIR: inDir2, WS_OUTPUT_DIR: outDir2 };
  delete env2.MAKEFUN_INPUT_DIR; delete env2.MAKEFUN_OUTPUT_DIR;
  const r2 = spawnSync(process.execPath, [main], { env: env2 });
  if (r2.status !== 0) throw new Error(`ws dir mode exit ${r2.status}: ${r2.stderr}`);
  check('ws dir mode stdout empty', r2.stdout, '');
  check('ws dir mode file', readFileSync(join(outDir2, 'case43.out')), 'ws fallback');
}

// Fuzz against a reference implementation of the stated rules. Only space
// and tab are whitespace (String.trim would also strip VT/FF/NBSP/BOM, so
// it must not be used here).
function reference(text) {
  return text.split('\n').map((line) =>
    line.replace(/^[ \t]+/, '').replace(/[ \t]+$/, '').replace(/[ \t]+/g, ' ')).join('\n');
}
let seed = 123456789;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const alphabet = ['a', 'bb', ' ', '  ', '\t', '\t \t', '\n', 'é', '☃', 'word', '\v', '\f', '\u00A0', '\uFEFF'];
for (let i = 0; i < 300; i++) {
  let s = '';
  const n = Math.floor(rnd() * 60);
  for (let j = 0; j < n; j++) s += alphabet[Math.floor(rnd() * alphabet.length)];
  check(`fuzz ${i}`, runArg(s), reference(s));
}

// 50 MB timing (the stated maximum input size).
{
  const chunk = '  the quick\t\tbrown fox   jumps over\n\tthe lazy dog   \n';
  const big = chunk.repeat(Math.ceil((50 * 1024 * 1024) / chunk.length)).slice(0, 50 * 1024 * 1024);
  const f = join(tmp, 'big.in');
  writeFileSync(f, big);
  const t0 = process.hrtime.bigint();
  const r = spawnSync(process.execPath, [main, f], { maxBuffer: 64 * 1024 * 1024 });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  if (r.status !== 0) throw new Error(`big exit ${r.status}`);
  check('50MB output', r.stdout, reference(big));
  console.log(`50 MB input normalized in ${ms.toFixed(0)} ms (incl. process start), output ${r.stdout.length} bytes`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
