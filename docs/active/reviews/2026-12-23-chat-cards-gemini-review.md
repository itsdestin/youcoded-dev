---
status: active
---
# Chat cards: final outside review (Gemini Neon, extra-high effort)

Read-only review of the whole branch at app commit `a08e3b394`. Each finding was checked against the code or by running it.
All 20 were real and are fixed. Tests are in `chat-cards-second-review`, `card-shows-whole-request`, `command-gist`, `ask-queue`, `step-list` and
`specialists-chip-claude-code`; findings marked (picture) or (code) have no test of their own.

| # | Weight | Finding | Result |
|---|---|---|---|
| G1 | High | The automatic check did not hear a No that carried a note | accepted, fixed |
| G2 | High | "Allow for this chat" offered where the app would not remember it | accepted, fixed: not offered when the automatic check stopped |
| G3 | High | A filter that starts a program or writes a file was not mentioned | accepted, fixed |
| G4 | High | Apostrophes, `$(…)` and `if` could hide a delete or a push from the summary | accepted, fixed |
| G5 | High | What a plan's Yes also allows was hidden until after the Yes | accepted, fixed: one sentence on the plan card |
| G6 | Medium | A delete after `cd` was called "this folder"; paths that climb out read as local | accepted, fixed |
| G7 | Medium | Specialists popup had buttons beside a shortened request | accepted, fixed: the whole request is shown |
| G8 | Medium | Color picker arrows moved to colors that were not drawn | accepted, fixed |
| G9 | Medium | Step list scrolled when a step closed, not when it opened | accepted, fixed |
| G10 | Medium | Password card overlapped its surroundings inside a specialist's card | accepted, fixed (picture) |
| G11 | Medium | Reasoning after the first words never showed as still going | accepted, fixed |
| G12 | Medium | Confirm said "in this project" for a permission that covers every project | accepted, fixed (code) |
| G13 | Medium | A dangerous request lost its red card when its buttons stopped working | accepted, fixed |
| G14 | Medium | Small-window questions: no count or asker, un-picking moved on, notes sent as picks | accepted, fixed |
| G15 | Medium | A held or stray Enter could answer a question that had just appeared | accepted, fixed |
| G16 | Low | Two less common edit tools and PowerShell drew as raw fields | accepted, fixed (part code) |
| G17 | Low | No on a plan could do nothing without saying so | accepted, fixed: No is off while words cannot be sent (code) |
| G18 | Low | "All happens in this folder" said for paths held in a variable | accepted, fixed |
| G19 | Low | Focus rings, hover on touch screens, unused styles, stale comments | accepted, fixed (code) |
| G20 | Low | Two tests did not test what they claimed | accepted, rewritten |

Not from the review, seen on the way: "Wren wants to: Running a command" in the specialists popup is ungrammatical. It predates this branch and was left alone.
