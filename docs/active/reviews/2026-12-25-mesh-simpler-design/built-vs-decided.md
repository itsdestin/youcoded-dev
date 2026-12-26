---
status: active
---
Nothing was changed, built or run. This is from reading code and his raw answers. File names without a folder are in `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/renderer/components/mesh/`; `src/` means the desktop `src`. "Simplify" is the deck `mesh-sync.simplify`.

## A. Missing, broken or different

1. **No unlock before removing a device. Check with him first.**
   - He chose unlock to remove (questions-12 Q-9) and unlock plus a notice to add (questions-13 Q-5). He said yes to unlock again in questions-14 U-11 and design-devices B-6.
   - The code has none on purpose, citing an "owner decision 2026-12-06" (`src/main/mesh/devices-ui.ts:6`).
   - DECISIONS.md line 36 admits his words for that were not found. I found none in the answer files or `take-u.txt`.
   - He did approve "Joining or combining is one confirm, no lock step" (review-devices R-6). That covers adding, not removing.

2. **No explanation of the risks.**
   - Questions-14 U-11 note: explanations in "settings menus and (i) popups… adequeately explain risks". Design-chats C-7 asked for what the relay is, its risks and alternatives. Design-chats-3 S-2, an "About Sync between devices" page, got a yes.
   - No such page, (i) or trust warning exists in the Mesh screens.
   - He later rejected changes to his cloud caching text (Simplify Q-25, Q-32), so that card should stay as it is.

3. **Linux with no password safe gives no reason.**
   - He picked "Refuse and explain" (questions-15 P-3).
   - It refuses, but the refusal records no reason (`src/main/mesh/boot-hook.ts:165`). The screen says "no reason came back" (`mesh-words.ts:64`, `DevicesStartFailed.tsx:24`).

4. **"X is not currently supported from a remote client" is never shown.**
   - Questions-4 Q-14 note asked for it on all surfaces.
   - The sentence and central list exist (`src/shared/watch-limits.ts:7-16`), but no screen calls them. I did not trace what browser and Office panels show instead.

5. **A dropped sentence is still there.** "This device is not paired with any other yet." He ticked dropping it (Simplify L-17 "unpaired"). Still drawn at `DevicesViews.tsx:74`, words at `mesh-words.ts:102`.

6. **Several files Windows can't name.** He rejected the design: "this is kinda terrible ui/ux" (Simplify L-29 "many"). No replacement is built; each file gets its own sentence (`mesh-words.ts:311`).

7. **Page for a synced project whose folder is gone.** "i think we can clean this up a bit" (Simplify L-28). The redraw is unanswered.

8. **Small wording leftover.** He said change "stopped" to "Sync paused" (Simplify L-26). The chip does, but the dot's label is still "Sync stopped" (`src/renderer/components/sync-dot-state.ts:72`).

**Release step, not a bug:** a packaged build needs a hand-made `mesh-switch.json` (`src/main/mesh/config.ts:6-10`), so nobody gets the feature until that is flipped.

## B. Built but never asked for

| What | Size | Safe to delete? |
|---|---|---|
| "Held files" copy failure: `project-copy-failure.ts:12`, `ProjectCopyStrip.tsx:151`, `mesh-words.ts:251`. Nothing in the engine produces it. | about 15 lines | Yes, with its mock and type |
| Remote-browser versions of Try again, Send back and Started (`src/main/ipc/mesh.ts:36-70`, `StuckStrip.tsx:27-43`, `WatchChat.tsx:138`). He put full remote access after the first release (remote Q-1 "after"). | about 60 lines | Probably. A remote visitor would lose those buttons, so hide the bar there too |
| "Set up sync again" and its confirmation. His only answer: "confused. when would this actually happen?" (project-copy-3 Q-5). I found no later approval. | about 40 lines | Not alone: a project with wiped history would have no way back |
| Draft problem sentences: history rebuilt, trash failed, never arrived, kept changing, refused (`mesh-words.ts:275-304`) | about 30 lines | Merge into one general error, don't drop silently |
| About 50 separate failure reasons (`mesh-words.ts:387-450`), many marked DRAFT | about 60 lines | Most can fall to the general error |
| "Opening this chat on this device…" (`watchWords.continuing`), no use found | 1 line | Yes, after `knip` |

`carrier-memory.ts` (180 lines) is used only by tests but sits in `src/main/mesh`. Move it; don't delete it.

## C. He said it should not exist, or was overcomplicated

- **"That device does not have this chat's project."** He rejected the refusal: "what the fuck is this?" (Simplify L-15 "refused"). The normal path now opens the sync window, but the sentence remains as a fallback (`mesh-words.ts:443`).
- **Problem popup on Resume rows.** He called a similar menu "terrible": it "gives no direction or actionable material" (Simplify Q-20; also Q-33).
  - `SyncProblems.tsx:91-130` still lists problems, some with nothing to press. It is drawn from `src/renderer/components/ResumeBrowser.tsx`.
  - He later chose one status label (Simplify Q-77 "a"). That question showed a project's page, so removing the Resume mark is my reading. He originally approved a mark in project-copy-3 Q-1.
- **Settings files needing approval.** "what are you talking about?" (project-copy-3 Q-7), and copying should "literally be the same as enabling the existing sycn feature" (project-copy E-9). The held-files leftover in B comes from this.
- **Not a violation:** the red "Chat failed" bar. He questioned it (Simplify Q-28, 04:45), then approved it with changes (Q-28, 05:03).

## D. Contradictions in the record

| Topic | Conflict | Latest intent |
|---|---|---|
| Unlock | Record says dropped; his raw answers say required | Unlock for removing still stands until he says otherwise |
| Remove warning | "No warning" (questions-15 P-13) vs keeping "Anything it had not sent is lost…" (Simplify L-17 "remove") | Keep the sentence; code does |
| Version delete sentence | Accepted (Simplify Q-37), later cut (Simplify L-18 "deleted") | Cut; code does |
| Moving during a reply | Drop the unfinished reply (questions-14 U-9) vs "The switch waits for a running reply to end" (Simplify L-15 "wait") | Wait if the other device is on; drop only if it is offline |
| 50 MB limit | Old limit vs Simplify L-18 "fifty" | No limit between paired devices; only the old GitHub backup has one |
| Relay-full notices | Recommended wording vs "i don't think we should be communicating most of this" (questions-15 R-3) | Say something only when a chat he opens is affected |

## E. Still open and unavoidable

1. **Unlock before removing a device:** yes or no.
2. **Risk explanation:** he must approve the words. He wants "end-to-end encrypted" with a few concise caveats (questions-15 P-4).
3. **Four unanswered Simplify questions.** Suggested defaults:
   - **Q-78, missing synced folder:** a button to bring the files back.
   - **Q-79, many Windows names:** one line with a count.
   - **Q-80, files from "No folder" chats:** don't move them, and say so.
   - **Q-81, home-folder chats:** ask, as today.

## F. Counts

These are approximate. I grouped related rows and did not keep a strict tally.

- **Checked:** about 110 decisions a user would notice
- **Holding:** about 90
- **Failing or incomplete:** 8 (section A)
- **Not verifiable by reading:** about 12. These include sleep and wake behaviour, Windows and Mac network prompts, real transfer speed, phone layout and centring, and whether home-wifi sync works in a packaged build.
