# Whitespace Squeezer

[![make.fun · u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/xinchenjj/makefun-whitespace/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/xinchenjj/makefun-whitespace/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)

Fastest Node 22 whitespace normalizer. Standard library only, no network,
no child processes, no WASM, no compiled binaries — one `main.ts`.

## Rules implemented

- Whitespace is exactly space (0x20) and tab (0x09); the only line ending
  is LF (0x0a). Every run of consecutive spaces or tabs collapses to a
  single space.
- Each line is trimmed: no leading or trailing spaces or tabs remain on
  any line.
- VT, FF, CR, NBSP, Unicode spaces, BOM and every other byte are ordinary
  text, preserved as-is; spaces/tabs next to them still squeeze and trim
  as usual.
- Empty lines stay empty; the line structure is unchanged — newlines are
  neither added nor removed, and no trailing newline is added that the
  input lacks.
- Input is UTF-8, 0 bytes to 50 MB. Output is exactly the normalized bytes,
  exit code 0, nothing extra on stdout or stderr.

## Invocation

Both shapes are supported:

```sh
node main.ts <file>   # read the file, write normalized bytes to stdout
node main.ts          # read the unique file in the input directory,
                      # write <output>/<id>.out  ("<id>.in" -> "<id>.out")
```

The directories come from `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` first
(the grader sets them to `/input` and `/output`), then
`WS_INPUT_DIR` / `WS_OUTPUT_DIR`, then `/input` and `/output`.

## How it is fast

One in-place byte pass over the input buffer. UTF-8 multi-byte sequences
never contain bytes below 0x80, so scanning raw bytes for space/tab/LF is
exact — no decoding, no regex, no string splitting or joining. The write
cursor never passes the read cursor, so the output is a subarray of the
input and no second buffer is allocated. A 50 MB input normalizes in
~0.18 s of CPU in local measurement (vs ~2.0 s for a split/regex/trim/join
implementation), comfortably inside a 2.05 s per-test budget including
process start (~0.62 s end to end locally).

## Tests

```sh
node test.mjs
```

331 checks: edge cases (empty input, whitespace-only lines, blank-line
preservation, no trailing newline, tabs, Unicode text, and VT/FF/CR/NBSP/
BOM/Unicode spaces preserved as ordinary text with neighbouring spaces and
tabs still squeezed/trimmed), the `/input` → `/output` shape (both the
`MAKEFUN_*` and `WS_*` directory variables), 300 randomized fuzz cases
against a reference implementation, and a 50 MB timing run with byte-exact
output comparison.

## Structure

```
main.ts             the program (Node 22, standard library only)
test.mjs            local tests (not needed by the entry)
.makefun/owner.json make.fun wallet declaration
LICENSE             MIT
```

The whole repository is well under 1 MiB.
