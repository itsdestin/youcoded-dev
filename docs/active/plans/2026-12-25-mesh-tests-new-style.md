---
status: draft
---
# Mesh tests: convert to the new style before the Mesh joins

Waits for: youcoded#903 (session/test-suite-rethink-restore) in polish (that session sends the commit), then polish merged into the Mesh branch.

- Rules: `desktop/CLAUDE.md`, "How tests are written here". Guard: `desktop/tests/no-sentence-pins.test.ts` (32 Mesh files flagged at 24292d869: 16 new, 16 edited).
- Exact wording is never pinned, Destin's approved sentences included. Test the state chosen, that the notice is present, and any value the test fed in. Give each approved sentence's state a named workbench screen instead.
- `desktop/tests/mesh/**`: light touch. Keep the move and sync simulators. Fold tiny per-task files into their feature's file, drop cases a larger scenario proves, titles say behaviour (no dates, ids).
- Before removing a case, in a worktree: `node scripts/mutation-check.mjs --src <source> --tests <kept> --versus <old>` from `desktop/`. No target count.
