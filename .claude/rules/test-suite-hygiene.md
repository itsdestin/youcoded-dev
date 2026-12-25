---
paths:
  - "**/desktop/vitest.config.ts"
  - "**/desktop/tests/global-setup.ts"
  - "**/desktop/tests/setup-dom.ts"
  - "**/desktop/tests/setup-waitfor.ts"
  - "**/desktop/tests/**/*.test.ts"
  - "**/desktop/tests/**/*.test.tsx"
  - "**/desktop/src/**/*.test.ts"
  - "**/desktop/src/**/*.test.tsx"
  - "**/docs/*/plans/**"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/vitest.config.ts
    contains: "youcoded-vitest-home-"
  - path: youcoded/desktop/vitest.config.ts
    contains: "testTimeout: 30_000"
  - path: youcoded/desktop/tests/setup-dom.ts
    contains: "cleanup"
  - path: youcoded/desktop/tests/setup-waitfor.ts
    contains: "DEFAULT_WAIT_FOR_MS"
  - path: youcoded/desktop/test-engine/harness-eval.mjs
    contains: "YOUCODED_EVAL_RUNS_DIR"
  - test: youcoded/desktop/tests/home-isolation.test.ts
  - path: youcoded/desktop/vitest.config.ts
    contains: "TMP_REAL"
  - path: scripts/ast-grep/rules/test-file-url-to-path.yml
  - path: scripts/ast-grep/rules/iframe-sandbox-no-allow-same-origin.yml
  - path: scripts/ast-grep/rules/test-name-describes-behaviour.yml
---

# Tests that stay green under load, and on Windows

Depth: `docs/testing-under-load.md`. PRs run Linux only; Windows and macOS break after merge.

- **Windows:** use `fileURLToPath(new URL(…))`, never `.pathname`; fixtures in the test's temp dir; `mode & 0o077` and names with `"` or newlines are POSIX-only; strip `\r` from text reads. Guard: `test-file-url-to-path`.
- **Never assert wall-clock time:** budgets measure CPU time (`budgetCpuPerTest()`).
- **Unmount what you render** and clear outliving timers (`tests/setup-dom.ts`).
- **No fixed sleeps or real polls:** wait on an event or `vi.waitFor`; fake intervals; wait for the positive signal, then settle for the negative (comment "settle"). Guard: `test-waits.test.ts`.
- **Budgets are measured:** suite 30 s, `vi.waitFor` separately 15 s. A heavy one-time `import()` or fixture is warmed in `beforeAll` under its own named budget, never in the first test. A longer budget is a named constant with its measurement; if it needs raising twice, wait on a signal instead.
- **Output goes to a temp dir**, removed with `maxRetries`.
- **The HOME sandbox is per run** (`YOUCODED_TEST_HOME`); no import-time filesystem side effect. Guard: `home-isolation.test.ts`.
- **A guard you did not break is untested:** break the real site, see red, restore, paste the run (`-t "<name>"`). A new source-text guard needs a reason a rule cannot express.
- **A test lives with its feature** (`tests/<module>.test.ts`, never a new file per task), titled by behaviour: no dates, `§` or task ids. Guard: `test-name-describes-behaviour`.
- **Never pin wording or styling** (Destin, 2026-11-01): no test asserts exact user-facing copy, a CSS class or a style value; find elements by role or label and assert what happened. Looks and copy are judged on the screenshot review. A class that alone shows a behaviour carries `// styling-hook: <reason>`. Guard: `no-sentence-pins.test.ts`.
- **One larger user-path test beats many small ones;** prove a cut with `desktop/scripts/mutation-check.mjs --versus <old tests>`.
- **Before calling a failure flaky:** run it alone and on a pristine `origin/master` worktree. Never manufacture load (the machine is shared). Then fix it now; never file it.
