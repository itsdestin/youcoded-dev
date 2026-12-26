---
status: active
---
# Mesh: shared brief for every builder and reviewer

Third session on this feature. The two before it lost Destin's trust the same way: they patched case after case, grew the code after being asked to shrink it, and asked him again about things he had decided. Do not repeat that.

## What he asked for (his words, 2026-12-25)
- "hyper-focus on getting the feature to completion, while also greatly improving the simplicity and reliability of the code"
- "instead of patching or working around 5 million different failure/problem cases, i wanted more reliable, smaller, code that was less likely to present users with issues or failure cases in the first place"
- Earlier, 2026-12-22: "a TON of bugs, issues, edge cases, etc that got patched over and increased the size of the build where we might've been better off changing/improving underlying code/logic". "the cleanest and simplest version of itself when merged".

## What the feature is
Your own devices act as one YouCoded. Every device lists every chat; each chat runs on exactly one device; the others watch live, type into it, approve, and can take it over. Closing a chat anywhere closes it everywhere. A project downloads to a device when you turn sync on there, then stays in step. No account: devices pair by code. Server and home-wifi paths are both encrypted end to end. Phones are equals. One device can be the super-host. Bar: no lost messages, no quiet wrong answers, loud failures are OK.

**`docs/active/design/2026-11-07-mesh-sync/DECISIONS.md` is what he has decided that is true now, organised by area, with an Open list. Read it before anything else; his quoted words are used exactly.** (`DECISIONS-history.md` is the old log, partly wrong: sources only, and what older section numbers refer to.) It wins over design.md, plans, reviews and code. A question it answers is not asked again.

## Rules for this phase
1. **Smaller, by removing causes.** A good change makes a failure impossible and deletes the code that handled it. A new timer, retry, flag, state, journal or special case is a sign the design under it is wrong: stop and say so instead.
2. **The Mesh has never been released.** No compatibility with older Mesh builds, file formats, wire formats or half-migrated state. Only two exceptions: people moving from the released app's GitHub sync, and released phones and computers using Remote access.
3. **What users see stays as he decided it.** Dropping or changing something he approved is his call: list it, don't do it. Something nobody asked for is a candidate to delete.
4. **No new features.** A finding is worth fixing now only if it loses messages or files, quietly shows something wrong, or breaks a decision.
5. **Measure.** Report source lines (no tests), number of timers/limits, and number of states, before and after. Every step ends lower.
6. Evidence is a file and line, or a command and its output. Say what you did not check.

## Where
App: `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded` (branch `session/64-mesh-sync-build`; Mesh core is `desktop/src/main/mesh`). Server: `../wecoded-marketplace/worker`. Earlier simplicity review: `docs/active/reviews/2026-12-22-mesh-simplicity/` (a starting point, partly done, not authority).
