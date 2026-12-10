# Test sort — helper brief

You are sorting one batch of the YouCoded desktop app's test files. READ-ONLY job: you judge, you do
not edit, delete or run anything.

Root: `/home/destin/youcoded-dev/worktrees/sessions/test-suite-rethink/youcoded/desktop`
(tests in `tests/`, app code in `src/`). Your batch is the list of files in the chunk file you were
given (path + line count, relative to that root).

## Hard limits
- Do NOT run tests, builds, type checks, vitest, npm or node scripts. The computer is overloaded and
  has crashed under load. Reading and `rg` only.
- Do not edit any file except your one output file.
- Do not spawn other agents.

## The owner's two questions (his words)
1. "we shouldn't waste time testing a small element, if that small element breaking would break a
   bigger element we could test instead."
2. "if the test is as long as the code its testing, its probably wasteful and more effort than its
   worth."
His guess: "there are a lot of elements we could consolidate or drop entirely."
Also a standing rule: no test may check exact wording, styling/class names, or read the app's source
code as text to pin a line.

## What to do per file
Read the test file (skim long case tables; read every `it(`/`test(` title and enough bodies to know
what is really checked). Open the code it tests (`rg` the imports) far enough to know its size and
what it does. Then decide, per file, ONE verdict:

- `KEEP` — it catches a break a user would feel (lost data, wrong result, security/privacy, crash,
  a feature that stops working) and no bigger test in the app would catch the same break.
- `DROP` — the whole file is waste: it restates the code, checks only a constant/shape/wording/style,
  tests a stand-in rather than app code, or every case is caught by a named bigger test.
- `SHRINK` — some cases are waste by the rules above; name which (titles or line ranges) and how many
  lines go.
- `MERGE` — it is fine but duplicates setup or cases with sibling files; name the file(s) it should
  fold into and the lines saved by sharing setup/case tables.
- `REPLACE` — many small-element cases that ONE bigger behaviour test would cover better; say what
  that bigger test would do. Only when the result is clearly less code.

Be honest and specific. A wrong DROP removes real protection, so:
- For DROP/SHRINK because "a bigger test covers it", you must NAME the covering test file and the
  case, having opened it and checked it really exercises that code path. If you cannot name one, it
  is not covered.
- Security, privacy, data-loss, sync and permission tests: KEEP unless plainly duplicated.
- Do not pad. If the batch is mostly real, say so; "mostly KEEP" is a valid and useful result.
- Equally, do not default to KEEP out of caution: a test as long as its code that only mirrors the
  code's own branches with mocks for everything is waste. Say so.

`confidence`: `high` (you read both sides and are sure), `medium`, or `low` (needs a break-the-code
proof before acting).

## Output
Write ONE tab-separated file at the output path you were given, header row exactly:

`file	test_lines	code_file	code_lines	verdict	lines_saved	confidence	what_break_it_catches	why	covering_test_or_merge_target	cases_to_remove`

One row per file in your batch, every file, no tabs or newlines inside a field. `lines_saved` is a
number (0 for KEEP). Write the file as you go (append every ~10 files) so a crash loses little.

## Final reply (short)
Counts per verdict, total lines saved, and the 3 clearest examples of waste you found (file, what
it does, why it is waste) in plain words a non-developer can follow. Also name any pattern you saw
that repeats across files (e.g. "every IPC channel has a test that only checks its name exists").

## Added after the first batches came back
- Earlier helpers skimmed and returned vague cuts. For every SHRINK/DROP row, `cases_to_remove` must
  give exact line ranges (e.g. `L40-88; L120-141`) that can be deleted as-is, and you must have read
  those lines in full. Say in `why` which of three kinds each cut is: `style-or-wording pin`,
  `source-as-text`, or `covered-by-bigger-test` (the last needs the named covering case, opened and
  checked). A cut you could not pin to line ranges is `low` confidence.
