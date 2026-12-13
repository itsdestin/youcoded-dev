# Hygiene audit rubric (shared by all audit agents)

READ-ONLY. Do not edit, commit, stash, or run anything that writes into the repo. Write only your findings file.

## Where things are
- Repo under review (YouCoded app, at origin/master dc756d92e, 2026-12-07):
  /home/destin/youcoded-dev/worktrees/sessions/codebase-hygiene-audit/youcoded
  (has git history; run `git log`/`git blame` there)
- Workspace guidance (agent docs about the app): /home/destin/youcoded-dev/worktrees/sessions/codebase-hygiene-audit
  (CLAUDE.md, docs/MAP.md, docs/PITFALLS.md, .claude/rules/*.md)
- Pre-computed data in /tmp/claude-1000/s/473690572103/scratchpad/:
  - age.tsv: `<days since last commit>\t<path>` for every file in the app repo (app is ~9 months old; 180+ days = "long untouched")
  - knip.txt: dead-code checker output (unused exports / exported types). It found NO unused files.
  - clones.txt: duplicated code blocks (>=15 lines) found by jscpd
  - comment-density.tsv: comment-line ratio per source file

## What counts as a finding (classify each)
- WRONG: says something false about current code/behaviour; would mislead a human or an AI agent into a bug.
- STALE: refers to a removed file/function/setting/flow, an old version, a finished migration, or the archived `youcoded-core` plugin as if live.
- CONTRADICTION: two places (code vs code, doc vs code, doc vs doc) disagree.
- DUPLICATE: the same knowledge/logic maintained in 2+ places that can drift.
- NOISE: comment restates the code, commented-out code, changelog/diary narrative ("on 2026-05-04 we changed...", "previously this did X") with no current relevance, or the same long explanation pasted in many spots.
- DEAD: code/file nothing uses (verify with repo-wide `rg` including tests, scripts, configs, Kotlin, string-based lookups/IPC channel names).

## Important constraints
- The owner does not read code; WHY comments are how he follows changes, and the project REQUIRES a WHY comment at every non-trivial edit. Do NOT flag a comment just for being long or for explaining why. Flag it only if it is wrong, stale, pure restatement, diary narrative with no bearing on today's code, or duplicated.
- Evidence or it isn't a finding: every finding cites `path:line` and the proof (the rg command + result, the git date, the contradicting line). Verify every "unused"/"nothing references X" claim with a repo-wide search before writing it. Report your search scope honestly and say what you sampled vs read fully.
- Prefer few solid findings over many weak ones. Mark confidence High/Medium.

## Output
Write the full findings to /tmp/claude-1000/s/473690572103/scratchpad/findings/<your-area>.md as a table:
`# | class | confidence | path:line | what's wrong (1-2 sentences) | evidence | suggested fix`
then a short "Patterns" section (systemic causes you saw) and "Tooling ideas" (checks that would catch this class automatically next time).
Your final reply: <=300 words: counts by class, the 5 most important findings, the patterns. No file dumps.
