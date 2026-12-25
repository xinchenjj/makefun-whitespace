# Whitespace Squeezer

Fastest Node 22 whitespace normalizer. Standard library only, no network,
no child processes, no WASM, no compiled binaries — one `main.ts`.

## Rules implemented

- Every run of consecutive spaces or tabs collapses to a single space.
- Each line is trimmed: no leading or trailing whitespace remains on any line.
- Empty lines stay empty; the line structure is unchanged — newlines are
  neither added nor removed, and no trailing newline is added that the
  input lacks.
- Input is UTF-8, 0 bytes to 50 MB. Output is exactly the normalized bytes,
  exit code 0, nothing extra on stdout or stderr.

## Invocation

Both shapes are supported:

```sh
node main.ts <file>   # read the file, write normalized bytes to stdout
node main.ts          # read the unique file in /input,
                      # write /output/<id>.out  ("<id>.in" -> "<id>.out")
```

`WS_INPUT_DIR` / `WS_OUTPUT_DIR` override the directories for local testing.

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

321 checks: edge cases (empty input, whitespace-only lines, blank-line
preservation, no trailing newline, tabs, Unicode text, NBSP and ideographic
space left untouched, CR trimmed at line ends), the `/input` → `/output`
shape, 300 randomized fuzz cases against a reference implementation, and a
50 MB timing run with byte-exact output comparison.

## Structure

```
main.ts    the program (Node 22, standard library only)
test.mjs   local tests (not needed by the entry)
LICENSE    MIT
```

The whole repository is well under 1 MiB.
