// Whitespace Squeezer — fastest Node 22 normalizer (standard library only).
//
// Rules: whitespace is exactly space (0x20) and tab (0x09), and the only
// line ending is LF (0x0a). Every run of spaces/tabs collapses to a single
// space; each line is trimmed (no leading/trailing spaces or tabs); empty
// lines stay empty; the line structure is unchanged — newlines are neither
// added nor removed, and no trailing newline is added that the input lacks.
// VT, FF, CR, NBSP, Unicode spaces, BOM and every other byte are ordinary
// text and are preserved as-is (spaces/tabs next to them still squeeze/trim
// as usual). Output is exactly the normalized bytes, exit code 0, nothing
// on stdout/stderr beyond the result.
//
// Two invocation shapes are supported:
//   node main.ts <file>   read the UTF-8 file, write normalized bytes to stdout
//   node main.ts          read the unique file in the input directory, write
//                         the result to <output>/<id>.out ("<id>.in" -> "<id>.out")
// Directories come from MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR first, then
// WS_INPUT_DIR / WS_OUTPUT_DIR, then /input and /output.
//
// Implementation: one in-place byte pass over the input buffer. UTF-8
// multi-byte sequences never contain bytes below 0x80, so scanning raw bytes
// for space/tab/LF is exact and avoids decoding, regex, and string churn.
// The write cursor never passes the read cursor, so no second buffer is
// allocated; the output is a subarray of the input.

import { readFileSync, readdirSync, writeFileSync, writeSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SPACE = 0x20, TAB = 0x09, LF = 0x0a;

function normalize(buf: Buffer): Buffer {
  let w = 0;               // write cursor
  let pendingSpace = false; // a space/tab run after content on this line
  let lineStart = true;     // nothing emitted yet on this line (trim leading)
  for (let r = 0; r < buf.length; r++) {
    const c = buf[r];
    if (c === SPACE || c === TAB) {
      if (!lineStart) pendingSpace = true;
    } else if (c === LF) {
      pendingSpace = false;  // trim trailing whitespace before the newline
      lineStart = true;
      buf[w++] = LF;
    } else {
      if (pendingSpace) { buf[w++] = SPACE; pendingSpace = false; }
      lineStart = false;
      buf[w++] = c;
    }
  }
  // A pending space at EOF is trailing whitespace on the last line: dropped.
  return buf.subarray(0, w);
}

const arg = process.argv[2];
if (arg !== undefined) {
  writeSync(1, normalize(readFileSync(arg)));
} else {
  const inDir = process.env.MAKEFUN_INPUT_DIR ?? process.env.WS_INPUT_DIR ?? '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? process.env.WS_OUTPUT_DIR ?? '/output';
  const files = readdirSync(inDir).filter((f) => !f.startsWith('.'));
  const input = files.length === 1 ? files[0] : files.find((f) => f.endsWith('.in')) ?? files[0];
  const id = input.endsWith('.in') ? input.slice(0, -3) : input;
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, `${id}.out`), normalize(readFileSync(join(inDir, input))));
}
