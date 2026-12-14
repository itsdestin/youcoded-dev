---
status: active
---
# Antigravity (`agy`) session provider — build plan

Goal (Destin, 2026-12-14): one built feature in which he can hold a whole conversation and finish a task with a model through his Gemini subscription via Antigravity, inside YouCoded, with a Claude-Code-like experience. The agent is Antigravity's; YouCoded draws it (ACP, `agy acp`). Never read or copy `agy` credentials; never modify or proxy the harness (Terms §6). Android is out of v1 (decision Q-10).

Authoritative background (do not redo): `docs/active/investigations/2026-12-13-agy-session-provider/` — `03-the-map.md`, `04-provider-branch-census.md`, `05-answers-and-phase0.md` (recorded ACP traffic in `phase0-recordings/*.jsonl`, probe client `lib.mjs`).

## Rules for every builder
- Work only in `/home/destin/youcoded-dev/worktrees/sessions/agy-provider-mapping` (app repo `youcoded/`, desktop at `youcoded/desktop`). Branch `session/agy-provider-mapping`. Commit to it; no other branches; no merge, release, amend, reset.
- Do not touch the shared `youcoded/` checkout. Do not run or signal the user's installed app (`.claude/rules/live-app-safety.md`). Dependencies are hardlinked: never `npm ci`.
- Tests first for logic. A fake `agy acp` is a small node script (pattern: `desktop/tests/claude-code-mcp.test.ts`) replaying the real recordings. Follow `.claude/rules/test-suite-hygiene.md`: no wall-clock assertions, no fixed sleeps, temp dirs for output.
- `bash scripts/verify.sh <worktree>` must pass before a slice is reported done. Secrets scan before any push.
- Every provider branch is explicit; nothing may default an unknown provider to Claude or native (census groups; `session-manager.ts:699`).
- Visible UI (anything new a user sees) needs a design deck and Destin's approval first. Slices that only wire existing surfaces need none, but the after-walkthrough shows them.
- Annotate non-trivial edits with WHY comments. Read the `docs/MAP.md` rows and path-scoped rules before editing.

## Slices
| # | Content | Visible? |
|---|---|---|
| 1 | `ProviderCaps` table; widen `SessionProvider` with `antigravity`; fix silent defaults from the census; `AgyAcpClient` (JSON-RPC over stdio, one `agy acp` per chat); ACP → `TranscriptEvent` translator; fake-agy tests | no |
| 2 | Real chat: create/send/Stop/resume, tool cards and diffs, thinking, permissions (client-side Always allow, Destin to confirm), queued messages, slash commands, usage popup, title, restart persistence | existing surfaces only |
| 3 | Model picker: Antigravity models from ACP, bands by connection, "connected" derived only from ACP observations | picker rows (deck) |
| 4 | Skills through `agy plugin import claude`, plus removal/staleness | settings surface (deck) |
| 5 | Mesh adapter: `antigravity:<id>`, local provider record, replay of our saved history on another device | built against the Mesh branch |

Mesh status (survey 2026-12-14): `session/64-mesh-sync-build` is 814 commits ahead of and 31 behind master, unmerged, single-writer fix still open, knows only `claude-code` and `native`. Slice 5 waits for Mesh to reach master, or is built as a separate branch of this work on top of it. Slices 1–4 do not depend on it.

## Known gaps (no ACP equivalent)
Claude-style subagent/swarm/workflow cards, compaction markers, rewind, plan-approval flow. Show ACP `plan` as a plain plan note; do not advertise subagents in v1. Revisit once a real long chat is tested.

## Open decisions to return to (Destin, 2026-12-14: "we'll need to come back to this")
- **Mid-reply message order and receipt.** Measured in `05-answers-and-phase0.md` §8: a steer bubble drawn at send time can sit earlier than agy's own history (text turn); agy answers the *first* prompt ~5 ms after the steer arrives (usable receipt signal, 2 runs only); the steer's own answer arrives at turn end. Options: place the bubble after the reply streaming at send time (recommended), reconcile from agy's replay, or a real hold-until-turn-end queue. Not tested: several steers per turn.
- "Always allow" (client-side) is OFF until approved. Wording, mode chip, refusal display, welcome-back for Antigravity chats, handoff wording: listed in slice 2b's report, for the walkthrough deck.
- Signed-out error path is untested (an empty HOME still authenticated; the sign-in source is unknown).
