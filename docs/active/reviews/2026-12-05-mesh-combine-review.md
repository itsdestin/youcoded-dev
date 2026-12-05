# Mesh "combine" rule: can it hide something a person wrote or read?

Reviewer: independent (did not write the code). Target: `scratch/64-combine`, head `890d69ce6` (diff `09a7fda91..890d69ce6`, `desktop/src/main`). Checkout untouched (`git status` clean).
Tests and generator: `docs/active/prototypes/2026-11-14-mesh-phase0/combine-review/` (`vitest.config.ts`, `harness.ts`, `lines.ts`, `table.test.ts`, `hide.test.ts`, `forge.test.ts`, `fuzz.test.ts`, `table.json`).

## Verdict: NOT SAFE

Two copies that differ only in lines the conversation chain skips are called "identical" or "prefix". One is then absorbed and shown nowhere. Reproduced end to end (real chat store, real claims, real relation writer, real `decide`).

Hidden-content scenario (R1, reproduced): the person types a message while Claude is busy. Claude Code records it ONLY as an `attachment` line (`queued_command`), and the app's own reader shows it as the person's message (`transcript-watcher.ts` `queuedPromptText`). The chain skips that line. Device A's copy is `[question, answer, typed-while-busy message]`. Device B's copy is `[question, answer]`. The verdict is "identical". The winner is the claim marked ran-here, else the lower claim id, so if B wins, A's typed message appears in no shown version. With no ran-here flag, 4 of 8 device pairings hid it (the winner is a coin flip on the claim id). Same outcome when the shorter copy ends with that line and the longer copy continues without it (R2, prefix verdict).

Also: a forged or broken relation from any paired device absorbs any copy (F1 to F4), and a mixed-basis relation set makes `decide` throw (M1). Neither is a quiet loss from an honest device. See findings.

Other good news: the byte side is sound. The chain covers every raw byte of each user/assistant line, so two visibly different messages never match. 2,502 honest random histories, 5,068 absorptions: every absorbed copy was a true conversation prefix or equal of its winner, and every arrival order gave the same verdict.

## Line types (real shapes, real `analyseLine`; full list in `table.json`)

"Chain" = in the conversation chain. "Notice" = a person would see or care if it went missing.

| Line | Chain | Person would notice? |
|---|---|---|
| user: typed prompt, tool_result, isCompactSummary, isMeta, sidechain | IN | yes (all shown or fed to the model) |
| assistant: text, tool_use, thinking | IN | yes |
| invalid JSON / oversize line | IN (fails toward "differ") | n/a, safe |
| attachment `queued_command` prompt (typed while busy) | OUT | **YES: shown as the person's message** |
| attachment `queued_command` task-notification; `queue-operation enqueue` (task-notification) | OUT | **YES: finished background-task card; without it the card spins forever** |
| attachment `file` (@mention content), `edited_text_file`, `image`, `hook_success` | OUT | not drawn, but it is what the model was shown; lost on resume |
| `custom-title` (the user's rename) | OUT | **YES: the chat's name** |
| `ai-title`, `summary` (old title line), `agent-name` | OUT | mild (auto titles) |
| system `compact_boundary`, `local_command`, `informational`, `api_error`, `turn_duration` | OUT | compaction marker is rebuilt from the summary user line (IN); the rest are minor |
| `file-history-snapshot` | OUT | rewind data; invisible until used |
| `queue-operation dequeue`, `last-prompt`, `permission-mode`, `progress`, `pr-link`, `tag`, no-`type` object | OUT | no |
| native: user-message, assistant-text, tool-use, tool-result, assistant-thinking, turn-complete, user-interrupt, compact-summary, context-clear | IN | yes |
| native `model-switch` | OUT | **YES: draws a "Model switched to ..." marker** |
| native `background-task` | OUT | **YES: card end state** |
| native `skill-invoked` | OUT | yes (chip) |
| native `subagent-usage`, `replay-complete`, session header (no type) | OUT | usage numbers only / no |

Order: bookkeeping lines moved relative to conversation lines change nothing (tested). The excluded lines' position is not recorded anywhere. Normalisation: none. The chain is SHA-256 over full raw bytes including the newline, so key order, whitespace, ids, timestamps and CRLF all change the value (5 variants gave 5 values). No false "identical". "False second versions for identical conversations" can only come from the two devices both WRITING different bytes into conversation lines; copying a file gives equal bytes. I did not measure real chats (not permitted), so how often the app on each device appends its own conversation lines is not covered.

## Findings

### F1 (high): visible lines outside the chain are absorbed with the losing copy
Repros R1, R1b, R2, R3, R4, R5, R6, R7 in `hide.test.ts` (all pass = bug reproduces): typed-while-busy message, rename, background-task notice, @mention file, native model-switch marker plus background-task card, and a chat whose file has zero conversation lines yet (conv head = seed, "a prefix of everything", absorbed by any copy).
Control C1 (copies differing in a conversation line stay two versions) passes.
Smallest fix: add the visible types to the allow-list in `store/classify.ts` and bump `CLASSIFIER_VERSION`. Candidates: `attachment`/`queued_command`, `queue-operation`/`enqueue`, `custom-title`, native `model-switch`, `background-task`, `skill-invoked`. Keep `ai-title`, hooks, snapshots and progress out. Effect: a copy holding such a line the other lacks becomes "two versions" (the acceptable direction). Do it before any real claim carries `conv`; otherwise old claims no longer compare.
Safer in the long run: invert to a deny-list of known noise, so new Claude Code line types fail toward "differ". Cost: a new noisy type causes false second versions until listed (the `bridge-session` problem cited in `classify.ts`).
Not a fix: the identical-verdict tie-break (ran-here, then claim id) ignores excluded content, so it can always pick the poorer copy.

### F2 (medium): any paired device can absorb any copy
`decide` never checks who signed a relation. F1-test: device C, which wrote neither claim, writes `prefix:true, basis:'conversation'` over two diverging copies, and one is absorbed. F3: a device claims `conv.lines=999`, any hash, ran-here, writes the relation itself, and absorbs an honest copy and becomes host. F4: with an honest "differ" and a forged "prefix" for the same pair, the lowest entry id wins, and a member picks the entry time to get the lowest id (4 tries). All devices agree on the wrong answer. The old raw rule has the same hole (F2 test), so this is inherited, not new. Random forged relations in 2,522 histories gave 21 wrong absorbs.
Smallest fix: in `decide`, honour a conversation-basis relation only if its signer is the host of the longer claim (the rule `planRelation` uses). That blocks F1-test and F4. A member lying in its own claim (F3) stays possible, since no one sees the bytes. Document it as "paired devices are trusted".

### F3 (medium, availability): mixed relation bases can make `decide` throw
M1 and 4 of 2,522 adversarial histories. The new rule orders copies by conversation line count for one relation and raw line count for another, so "dominates" can cycle. No tip is on top and `decide` throws `TypeError ... reading 'entries'`, for every device, for that chat. Any member can forge it. Honest cases are also possible if the old raw duty (still in `host-change.ts`) and `planRelation` both write for the same pair.
Smallest fix: ignore a raw-basis relation when both claims carry `conv`, and never throw when `top` is empty (fall back to all tips as separate versions).

### F4 (low): the verdict is sticky when the longer copy is later rolled back
S1: the longer device writes the relation, then is restored from an old backup. The relation stays. The absorbed copy is now longer than the host's real copy. `planRelation` refuses a new write (`cannot-verify`), but nothing revisits the old verdict. The lines survive on peers (replication), but nothing in `decide` surfaces them.
Fix: when the host's own copy no longer matches its claim, it writes a fresh claim. Needs the duty, which is not wired yet.

### Checked and fine
- Stale shorter claim (S2): the shorter device's later divergent lines are owed as a tail, `fate waiting`. When it writes a release with a finished reply, the lines return as a tail version (G1 test). With no finished reply they are "set aside", not shown (G2). That is the existing rule 10, and is the only way the absorbed copy returns. Typed-but-unanswered text later added to an absorbed copy is therefore hidden by design.
- Conversation-basis relation naming claims without `conv`: ignored (F5). A relation from another chat names unknown claims, so nothing happens (F6).
- Two relations for one pair: lowest id, same on every device (all shuffles equal).
- Reach (item 5): nothing under `mesh/` reads `status`/`relVoid` except `decide` itself and `host-change.ts:185` (`Object.keys(d.status).length`). Replicator and store never read it, so an absorbed copy's lines are neither dropped nor excluded from replication or the storage policy (searched `relVoid`, `.status[`, `'loser'`, `decide(` over `src`). Delete: deleting the visible chat deletes the absorbed copy with it (one version, deleted, loser owes no version). Restore brings back the one chat and the absorbed claim does not reappear as its own version (D1). A delete written having seen only the shorter claim still covers the chat after the longer claim and relation arrive (D2).

### Adjacent, not in this diff
- `convHeadOf` and `planRelation` are exported but called nowhere (`index.ts` only), and `recordChat`/`ruleNineClaim` write claims without `conv`. At this head the rule is inert in the product.
- Only the first generation of a chat is claimed (`ruleNineClaim` stops once any claim exists; `recordChat` is skipped when this device is host with a summary). A rewritten file becomes a new version with no claim, so the verdict covers old content and the combine rule never judges the current content. `chat-feed.ts` calls this a seam. Also `copies.find(writer === owner)` in `host-change.releases` can pick the wrong one of one device's two versions.
- `chat-read.listChats` still lists every store version; no screen applies "absorbed = not shown" yet.

## Run counts
All with the checkout's vitest, 2 workers, temp HOME (guard in `harness.ts` refuses otherwise), machine load 8 to 19.
- Mine: 4 files, 29 tests, all pass (they pass because they assert the bad outcomes): `table` 3, `hide` 11, `forge` 13, `fuzz` 2. Run time about 17 s.
- Fuzz: 3,000 seeds each. Honest: 2,502 decided (others skipped for under 2 copies), 5,068 absorptions, 0 wrong, 0 throws, 0 left pending, 0 order-dependent. Adversarial (1 to 3 forged relations): 2,522 decided, 21 wrong absorbs, 4 throws, 0 order-dependent.
- Builder's own tests (`combine.test.ts`, `conv-hash-at.test.ts`): 14 of 14 pass.
- The fuzz "hid a visible item" count (1,490) is illustrative only: it uses a made-up visible item, not real lines.

## Not covered
Real chat files (not read); how often the app appends different conversation bytes on each device (false second versions); whether today's sync alters bytes; Windows/Android; eviction interplay with `conversationHashAt` (an `evicted` throw is not caught by `planRelation`, so it writes nothing); performance; wiring that does not exist yet; tail release logic beyond what decide reads.
