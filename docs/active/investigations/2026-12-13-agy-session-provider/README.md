---
status: active
archive: at-merge
date: 2026-12-13
type: investigation
tags: [antigravity, agy, acp, session-providers, native-runtime, claude-code, terms]
session: agy-provider-mapping
---

# Antigravity CLI (`agy`) as a fourth session provider — the map

**Archive at merge** (marked 2026-12-17; do not move before): this plan, `docs/active/investigations/2026-12-13-agy-session-provider/` (whole folder) and `docs/active/design/2026-12-13-agy-session-provider/` (the questions deck) go to `docs/archive/` with `status: shipped` when the branch merges. The living docs that replace them: `youcoded/docs/antigravity.md`, `youcoded/docs/agy-dependencies.md` and the Antigravity row in `docs/MAP.md`.

**Shape (Destin's decision, not reopened here):** the agent is Antigravity's, YouCoded draws it — the Claude Code relationship. Not a tool inside the native harness, never a model backend for our own tool loop.

**Current state (2026-12-16):** much of it is built on `session/agy-provider-mapping`. The only current plan is `docs/active/plans/2026-12-14-agy-session-provider-build.md`; the newest evidence is `06-review-2026-12-16.md`. Everything below "The answer in six lines" is the original 2026-12-13 research, kept for its reasoning. No longer true in it: the size estimate, "cannot be resumed on another computer" as a limit of the design, "what was not verified", and the recommendations in the question table (answers: file 05 and the plan's Decisions).

## Files

| File | What it holds |
|---|---|
| `README.md` | This page: answer, one correction to the brief, questions for Destin |
| `01-claude-code-wiring-and-why.md` | Part 1 — how Claude Code is wired in, why that way, Gemini prior art, native and ChatGPT compared |
| `02-what-agy-offers.md` | Part 2 — `agy acp`, headless, subcommands, ACP methods, Terms §6 |
| `03-the-map.md` | Part 3 — one row per connection point; ACP vs headless; what does not carry over; phases |
| `06-review-2026-12-16.md` | **Read this first**: the branch tested against real Antigravity 1.5.32, hooks included |
| `05-answers-and-phase0.md` | Destin's answers, three that changed the plan (mid-turn messages, cross-device resume, skills), and the first real probe of `agy` |
| `04-provider-branch-census.md` | The recount: 61 files / 229 sites branch on the session provider, grouped by family, with the silent-default list |

## The answer in six lines

1. **Use ACP (`agy acp`) over stdio, one process per session, in the main process**, translating ACP updates into the existing `TranscriptEvent` union and into our own on-disk event store. That is the native runtime's shape for everything the UI sees, with the Claude Code relationship for the agent. Do not emulate Claude Code's JSONL, hooks or PTY.
2. **Headless `stream-json` cannot carry the chat.** It has no permission callback (un-approvable tools are soft-denied, `control_request` ends the session), no Stop except a signal, and no `/model` or `/compact`. Keep headless and the CLI subcommands for read-only probes (`agy models`, `agy usage --json`).
3. **Terms §6:** every recommended connection point sits on the permitted side (ACP wrap, headless, MCP, skills, hooks, plugins are all named as permitted). Five points are grey and need Destin's call before building (listed in `03-the-map.md`). Four things are forbidden and are listed so nobody builds them.
4. **Size:** about **5–7 weeks** for one developer including the design deck (my judgment, anchored on the Codex spec's own 4-week estimate for a similar scope). **61 source files / 229 sites** branch on the session provider today, up from 23 files / 54 sites when the Codex spec counted on 2026-08-31.
5. **The dangerous part is not the spawn path.** **23 groups (about 40 sites) default to Claude or native by exclusion** and stay type-correct while being wrong — including `session-manager.ts:699`, which would literally launch `claude` for an unhandled provider. They are listed in `04-provider-branch-census.md`.
6. **Three design facts the UI must state:** `agy` decides when to ask (its own `settings.json` rules can silence permission cards); its conversations live in its own store, so a conversation cannot be resumed on another computer; chats go to Google under terms that let reviewers read them.

## A correction to the brief

The brief says ACP is newer than the Claude Code integration. **It is older.** Zed announced ACP on **2025-08-27** with Gemini CLI as the reference implementation; the `@zed-industries/claude-code-acp` adapter was created **2025-08-28** (npm). This repo's first commit is **2026-03-15** (`616b19de5`, Android; the PTY bridge for Claude Code is the fourth commit that day, `7384e5709`); the desktop app arrived 2026-04-06. ACP existed about **seven months** before the first line of the Claude Code integration, and the Gemini provider added 2026-04-10 was a bare PTY even though Gemini CLI already spoke ACP.

So the PTY-plus-transcript design was not chosen because ACP was unavailable. In the workspace docs and the commit messages I searched I found **no contemporaneous decision record** weighing ACP against it (the earliest ACP mention in the workspace is the 2026-05-21 harness landscape); the reasons in Part 1 are reconstructed from what the design gives that ACP does not, and from the later documents that did weigh ACP (2026-05-21, 2026-08-11, 2026-09-04). Caveat: "first commit" is this repo's history; if the project existed earlier elsewhere, that date is later than the true start.

## What was not verified

- Anything `agy` actually does at runtime: which ACP capabilities it advertises, whether a second `session/prompt` during a turn really steers, the shape of its thought/tool/permission updates, `agy usage --json`'s fields. **Phase 0 exists to answer these and needs Destin's yes** (install, sign-in, a few turns of quota).
- Android: no `agy` build for Android was found in the docs read; the install page was read for sign-in only.
- Sub-reads: five read-only helpers covered the send path, events-out path, persistence, and the native/marketplace side. Where a claim rests on their ranges and I did not reopen the file, `01-…` says so.
- ToS reading is a plain reading of the clause text, not legal advice.

## Update 2026-12-14: answers received

All 12 questions were answered on the deck. Three corrected my map: **Claude Code also steers mid-turn at a safe boundary** (I had said it waits), **cross-device resume is in scope** (I had said refuse), and **installed skills must work before this ships** (I had said later). A supported route for skills exists (`agy plugin import claude`). The first probe also corrected a claim: **an Android build of `agy` exists**. Estimate is now about 7–9 weeks. **Phase 0 then ran for real against `agy` 1.5.30 on Destin's account** and ACP carried every step of a chat on the first try: `05-answers-and-phase0.md` §6.

## Questions only Destin can answer (as first asked; see the update above)

Grouped by when they block work. The first blocks everything.

| # | Question | My recommendation |
|---|---|---|
| 1 | **Phase 0 consent.** May I install `agy` here, sign in (which Google account?) and spend a few turns of quota to record real ACP traffic as test fixtures? | Yes, on a throwaway Google account on the free tier (Gemini 4 Hydrogen is on every plan), capped at ~20 turns. Never touches the keyring files. |
| 2 | **Standing rule from the Codex spec (Q6):** wrap a third-party harness only when it is the sole path to capacity the user already paid for. Does `agy` pass? | Yes: plan quota (and the partner models on it) has no API surface, and Terms §6 forbids reaching it through our own loop. Record the rule so the next CLI request is answered first. |
| 3 | **Name and label.** "Antigravity", "Antigravity (coding agent)", or "Google agent"? Where in the picker? | "Antigravity" and say "coding agent" in the one-line description; same picker as Claude Code and YouCoded, not a separate group. |
| 4 | **Message while it is working:** `agy` over ACP *steers* the running turn; our queue strip *holds* messages until the turn ends. Which behaviour? | Keep our queue (consistent across providers) and offer "Send now (steer)" as the explicit button. |
| 5 | **Who owns "Always allow":** `agy` (its own `settings.json` rules, ACP says the agent owns remembered decisions) or our shared permission store consulted before each card? | `agy` owns it in v1 and the card says "Antigravity will remember this". One screen for the whole app is the cleaner end state but changes `agy`'s own config files. |
| 6 | **Data notice.** Google collects interactions, reviewers may read them, and some third-party models require telemetry on (Terms §5). Wording and where it shows? | Shown once at first Antigravity session and always reachable from the session's info popup. Copy to be approved on the deck. |
| 7 | **Cross-device resume.** Accept that an Antigravity conversation cannot be resumed on another computer (its state is in `agy`'s local store); the other computer can show the saved history read-only? | Accept for v1; say so in the handoff screen. |
| 8 | **Skills and MCP reaching `agy`.** Write enabled skills into `~/.gemini/config/skills` (a directory Google owns) now, or attach only per-session MCP tools and defer skills until ADR 008? | Per-session MCP tools in v1 (nothing written to Google's folders); skills export as a later phase. |
| 9 | **Gemini API key.** Let a user enter a Gemini API key in YouCoded and pass it to `agy` through the environment? Grey under §6(a). | No in v1. `agy` handles its own sign-in; we never hold a credential. |
| 10 | **Android.** Out of scope for v1 (desktop and the phone-as-remote-screen work; the phone backend would need an Android `agy` build that I could not find)? | Yes, out of scope. |
| 11 | **A generic ACP seam.** Build the client layer agent-neutral (any ACP agent can be described) but ship only `agy`, with no "custom agent command" UI? | Yes. Costs nothing extra now; other agents each need their own terms and sign-in decision. |
| 12 | **Mode chip.** Show Antigravity's own four modes (Default, Accept edits, Auto, Plan) in the status bar chip, as a third vocabulary beside Claude Code's and the native one? | Yes, shown as Antigravity's own words; never mapped onto "bypass" or "full-auto". |
