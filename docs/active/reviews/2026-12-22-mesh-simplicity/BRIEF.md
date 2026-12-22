---
status: active
---
# Mesh simplicity and reliability review: shared brief

**Why.** Destin, 2026-12-21, before the Mesh merges: "we should run some reviews to make sure the feature is as simple/robust/reliable as it can be ... i suspect there are probably a TON of bugs, issues, edge cases, etc that got patched over and increased the size of the build where we might've been better off changing/improving underlying code/logic/etc ... just want to make sure its the cleanest and simplest version of itself when merged"

**What.** App repo, commit `3104807a6` (worktree `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/integrate`; read committed code). About 52,000 added lines of app code and 60,000 of tests, built by many sessions since November. You built none of it. READ ONLY: change nothing, start no apps. Small measuring scripts go in the session scratchpad.

**The question is not only "is there a bug?"** It is: *which code exists to make up for a weak design underneath, and what would the simplest version that keeps the same promises be?*

Look for:
1. one fact with several owners, or stored in several places that must be kept in step;
2. overlapping states, flags, timers, retries, waits and repair passes, and which root cause each one covers. `git log -L` and `git log --follow` on a hotspot show the order the patches came in;
3. general machinery with one user; options, modes and paths nothing in the shipped app reaches; code for older builds of a feature that was never released (no Mesh build has been released, so there is nothing to stay compatible with);
4. layers that only pass values along;
5. tests that pin a workaround instead of a promise to the user, and duplicated tests;
6. comments and names so heavy with history that the rule is hard to find;
7. real bugs met on the way.

**Do not trade away:** nothing a person sent or Claude finished is ever lost or doubled; never two devices running one chat while they can reach each other; keys and content stay end-to-end encrypted; a removed device is really removed; Destin's decisions (`docs/active/design/2026-11-07-mesh-sync/DECISIONS.md` and the settled answers beside it). If simplicity would change one of his decisions or something he would see, say so and mark it OWNER.

**Baseline to compare against:** `docs/active/investigations/2026-11-14-mesh-phase0/simplify-study-v2.md` (its numbered rules), `design.md`, `DECISIONS.md`, `docs/active/plans/2026-12-16-mesh-one-writer.md`. Say where the code no longer matches its own rules.

**Be honest about value.** Size alone is not a fault; much of this guards against real failures. "Leave alone" is a good answer when it is right. A rewrite that loses a hard-won fix is worse than the mess: name the tests and past failures each simplification must keep passing. Prove dead code with a repo-wide search, dynamic use included.

**Output:** write `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/reviews/2026-12-22-mesh-simplicity/<area>.md` (do not commit), at most about 1,500 words:
- **Verdict** in three sentences: is the underlying design sound, and what is the main source of the extra size?
- **Map:** the handful of facts this area owns, who owns each today, who should.
- **Proposals**, best value first. Each: what is wrong underneath (file:line); the patches it caused; the simpler design; lines removed (an estimate, and how you got it); risk; what must be re-tested; Rebuild / Simplify / Delete; OWNER if it needs Destin.
- **Leave alone:** what looks heavy but earns its place, and why.
- **Bugs found:** confirmed or plausible, with a scenario.
- **Not checked.**
Then reply with the verdict, the top five proposals in one line each, and any serious bug.
