---
status: shipped
date: 2026-12-21
---
# Comment pass (codebase slimdown)

Read `2026-12-21-slimdown-builder-brief.md` first; all of it applies except "do not sweep comments".

A comment stays only if it helps an agent understand the code or avoid a mistake: something odd that is deliberate, a bug that would come back, an outside system's quirk, a limit you cannot see here. Short, present tense, true today.

- **Remove:** narration of the next line, history ("used to", "retired", "was"), dates, names, card, plan, phase and review numbers, repeats of a type or a test, essays that restate a doc.
- **Shorten:** most warnings fit in one to three lines. Keep the reason, drop the story.
- **Before deleting a warning, read the code under it.** If the warning still holds, keep it short. If a small test, a type or a clearer name can carry it, prefer that. If it is false, fix or delete it and list it in your report.
- **Read every one.** No pattern-based bulk delete: no script that strips comments by regex.
- **Tests and checks read some comments:** never touch `benign:`, `eslint-`, `oxlint-`, `@ts-`, `@vitest-environment`, `GENERATED-*`, "Pinned by", `settle:`, slice or region markers. Search tests/, scripts/ and the workspace's `scripts/ast-grep/` for a phrase before removing anything that looks like a marker.
- **Comment-only commits**, area by area, apart from logic. Prove each one changes no code: compile both versions with comments removed (`npx esbuild <file> --minify-whitespace`) and compare the output.
- Never put a security weakness or a private detail into a comment or commit.
