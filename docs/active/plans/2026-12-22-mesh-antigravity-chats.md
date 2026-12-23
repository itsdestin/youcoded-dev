---
status: draft
---
# Mesh: Antigravity chats sync and move

Decision: DECISIONS.md section 17, round 3 [L-4]. Code read at app `scratch/64-mesh-scratch/catchup` (`6fbda2131`). Nothing was run. Paths are under `desktop/src/main/` unless shown.

## Design: the native path, with a third chat kind
1. **What syncs:** only YouCoded's own file `~/.youcoded/antigravity-sessions/<folder>/<id>.jsonl`. It has the same line format as native chats. Never agy's store, sign-in, tool-server files, "Always allow" answers or agy's conversation id.
2. **Chat kind `antigravity`** (id `antigravity:<id>`), handled everywhere exactly like `native`. It needs its own name so a placed file lands in its own folder and starts the right program.
3. **Make the file append-only.**
4. **agy's conversation id stays on each device**, in the "one record per chat" of the move rebuild (step 4).

### Why step 3 is needed
The file is rewritten in place today:
- title, model, thinking level, mode, agy id and Clear rewrite line 1 (`agy/store.ts:162-196`);
- a refused message is deleted from the middle (`agy/store.ts:199-211`).

The feed treats a rewrite as a new copy of the chat (`mesh/store/adapter.ts:231,241`) and stops following after 16 (`mesh/chat-feed.ts:527-528`).

Change: line 1 is written once. Later changes are added as "setting changed" lines. A refused message gets an "ignore that message" line. History pages, search, reseed and the title must honour both. Old files need no conversion, apart from copying each agy id into the local record once.

## Moving, Continue here, and coming back
| Thing | What happens |
|---|---|
| Messages, tool cards, tool result text, helpers' steps, plan text | Travel: they are lines in the file |
| Project folder | **Must be fixed.** agy starts in line 1's folder and writes to a path made from it (`agy/manager.ts:378-395`, `455`). Pass the target's folder for both |
| Model, thinking level, mode | Carried. Model missing on target: the existing `model-missing` answer |
| Pictures and attached files | The file keeps only the typed words (`agy/host.ts:724-725`). Project files arrive with the project; others do not |
| Files agy keeps in `~/.gemini` (plan file, its own notes) | Lost |
| Waiting approval or question | Move is refused while a reply runs. Continue here: lost, ask again |
| Google's own memory of the chat | Lost on a new device; see reseed below |

**Coming back to a device that had the chat before:** resume its old agy conversation only if the chat's log shows nothing else has run it since. Otherwise start a new one from our copy. The old one is missing the newer turns and would answer as if they never happened. Cost: it also forgets the file contents it had read.

**No "talk only"** for these chats: no way was found to switch agy's tools off. The project must be on the target.

## How much the model forgets
The new conversation gets the newest **60,000 characters** since the last Clear (`agy/reseed.ts:7,46`): about 10,000 words, or 20 pages. Kept: messages, question answers, and a one-line note per tool call (300 characters). Dropped: everything a tool returned, and thinking (`reseed.ts:23-36`).

agy reports a 1,048,576-token window (recordings in `desktop/tests/fixtures/agy/`), so this is about 1.5% of it. Google publishes no size limit for this hand-over text.

**Proposal:** raise to 200,000 characters (about 70 pages, 5% of the window), and always keep the first request. First check on the real program that a fact at the very start is remembered, and what it costs in plan limit. No summary in this version: it needs an extra model call, and agy's compact gives us no summary text (`agy/acp-translator.ts:255-261`).

## Another device watching
Send, Stop, Compact and Clear already reach agy (`ipc/native.ts`). Broken for watchers, by reading the code:
- **Approvals are refused.** agy's request ids are `agy:<chat>:<n>` (`agy/acp-translator.ts:368,380`); the peer check forbids colons (`mesh/watch/policy.ts:235`). Fix: random ids shaped like native's.
- **Mode and thinking level cannot be changed:** the peer check drops them (`policy.ts:186-190`) and checks models against the native list.
- **The watching tab is labelled native** (`mesh/devices-ui.ts:292`), so it would draw the wrong chips.
- **Answering a question looks refused for every chat kind:** only allow or deny passes (`policy.ts:27`). Confirm separately.
- agy 1.6.0 gives up on a helper's approval after 60 seconds (`docs/antigravity.md:128`). That is tight from a phone.

## Phones
No phone runs agy today (`renderer/components/AntigravityBlock.tsx:50-51`). Google now serves an Android build (manifest `android_arm64`, 1.6.2), but Android only runs programs packed inside our app, so we would have to ship Google's program, which its terms do not clearly allow. A later card.

A phone reads, watches, types, approves and can move the chat between computers. With the computer off it reads only. Never offer a phone as a move target or show Continue here; say why.

## Target not ready
`ready` / Continue here ask, in order: installed; signed in (a live check, not last time's answer); Google notice accepted there; project folder; model. Each gets its own answer and, where possible, a button (Install, Sign in, Read notice). The notice is accepted on that device itself. Watching needs none of this. The start already refuses without the notice (`agy/manager.ts:330`).

Signing in with a different Google account on the target sends the quoted history under that account.

## Words that become untrue
- `docs/privacy.html:162`: "Antigravity chats are the exception: in this version they stay on the computer where you had them, and neither the chats nor their names sync." **Must change.**
- `docs/privacy.html:60`: "goes straight from your device to the AI company ... YouCoded's servers never see it." Already needs Mesh wording for every chat kind (watched typing goes via the other device; encrypted copies wait on our relay).
- `shared/agy-notice.ts:22-25` stays true. `docs/security.html` says nothing about this.
- `docs/antigravity.md:151` ("Storage, and why chats do not sync") and `:6` (desktop only) need updating.
- Google's terms (read 2026-12-22) allow a third-party screen over ACP and forbid sharing one plan between people. They say nothing about copying our own record of a chat.
- DECISIONS round 2's "setup screen says Antigravity chats stay on one device": do not build it.

## Old GitHub sync and daily backup
Leave both excluding these chats. Old sync stops for good when the Mesh is turned on. Backup copies come from the same switch as old sync (`conversations/service.ts:261,642`), so adding backup means splitting that switch and testing restore. A separate card.

## Work, size, order
| Part | Product lines | Can start |
|---|---|---|
| Append-only file, folder fix, local id record | 200 | now (record: after step 4) |
| Third chat kind: feed, store, wire, placing, rows, records, the six places in `d709a2a54` | 250 | now; mind the rebuild's files |
| Move: `ready`, start gate, mode, resume rule | 150 | after step 6 |
| Watching fixes | 100 | now |
| Screens, reseed size, docs | 100 | last |

About 800 product lines in about 30 files, plus about 800 test lines (estimates).

Tests: the file only grows after every kind of change; refused message hidden on both devices; move A to B to A starts fresh, move and return with no work resumes; different folder paths; each "not ready" answer; approval, mode and level from a peer; a phone is never a target; reseed limits. Then two real computers with a signed-in agy.

Ship in the first release as the last block. It does not change the move rebuild's steps, but adds a real-program two-computer run. If that fails, release without it and keep these chats local.

## Open
- Does the 200,000-character hand-over work, and what does it cost?
- Does closing agy prove its tool programs are gone (needed before giving a chat away)?
- Do agy's status chips, question cards and plan limits draw correctly on a watcher?
- Can a Raspberry Pi super-host sign agy in with no screen or password keeper?
