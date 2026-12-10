# YouCoded gap review: every gap and improvement avenue, and whether the project already plans it

As of 2026-12-04. Built from the earlier market comparison, a line-by-line check of 117 gaps against all work cards, design documents and unmerged branches, and one extra check of the Claude Code write guard (G60).

**Words used.** *Card* = a work item on the project's board. *Master* = the code that ships today. *Unmerged* = finished or partly finished work that sits on a side branch and is not in the app yet. *Native* = YouCoded's own assistant engine. *CC* = Claude Code running inside YouCoded. *Mesh* = the new feature that keeps your devices in step. *Size*: S = days, M = 1 to 4 weeks, L = 1 to 3 months, XL = over 3 months or needs a new service. Impact and size are judgement calls against the vision, not measurements.

## 1. Summary

Of 117 gaps, only 6 are already handled on master (and most of those only in part). Another 17 are being built, but all of that work is unmerged, so users get none of it yet. 6 have a design but no code, and 20 are planned or carded. The biggest groups are **32 parked as ideas** and **24 nobody has considered at all** (including the write guard, once checked properly). Only 2 are recorded owner decisions against changing something.

| Status | Gaps | What it means |
|---|---|---|
| On master already | 6 | In the shipped code (G81, G102, G105, G109, G111, G117; only G105 fully) |
| Built, not merged | 5 | Code exists on a side branch: G34, G63, G65, G75, G100 |
| Underway | 12 | Active work, some built, mostly unmerged: G01, G18, G55, G68, G76, G79, G96, G98, G108, G113, G114, G116 |
| Designing | 6 | Design exists, no code: G27, G52, G53, G54, G77, G90 |
| Planned | 20 | A card accepts it, little or nothing built |
| Parked | 32 | A card holds it as an idea or deferred; no real work |
| Blocked | 5 | Waiting on a decision or paperwork: G03, G04, G30, G58, G110 |
| Decided against | 2 | Owner chose to keep today's behaviour: G84, G88 |
| Idea only (vision, no card) | 5 | Appears in the vision map but no card: G10, G38, G40, G70, G112 |
| Truly unconsidered | 24 | Appears in no card, plan, design or branch (G60 included, see section 5) |
| **Total** | **117** | |

What this means for users: almost everything that would change their daily experience (Mesh sync, Pages automations, the iPhone app) is finished or nearly finished but not yet released. The new gaps with the most user impact are the ones nobody has looked at: **speed of multi-file jobs (G33), plug-in sign-in (G36), other languages (G106), and a warning when files change under you (G62)**.

---

## 2. The headline: gaps nobody plans, ranked by user impact

These are the "truly unconsidered" and "idea only" gaps. Ranked by how much users would notice. Competitor names come from the earlier market report.

| Rank | ID | Gap | Users experience today | Who does it well | Size | Recommendation |
|---|---|---|---|---|---|---|
| 1 | G106 | English only | The whole app, the voice model and the tour are English only. | No competitor documents it either, so a chance to lead | L-XL | Decide now. Cheapest first step is a rule that every new piece of text goes through a translation layer, so the bill does not grow with each feature. Pick languages later. |
| 2 | G33 | Native runs tool calls one at a time | Jobs that read ten files or search several things are slower than in Claude Code or Codex. | Claude Code, Codex (parallel calls) | M | Card it. Likely the best speed gain for the effort. Risk: two reads are safe in parallel, two edits are not, so edits must stay one at a time. |
| 3 | G36 | Native plug-ins cannot do "Sign in with Google/Notion" | Most useful connectors (mail, calendar, drive, notes) do not work in Native. The plug-in standard also changed 2026-07-28 and may break existing ones. | Claude Code, ChatGPT | M | Card it. This is the real unblocker for G58 (connectors), and no card mentions it. Settle it together with the paused Google decision (card 155). |
| 4 | G10 | No start without a paid plan (idea only) | A new user with no subscription must make an OpenRouter account, paste a key or download a model. Vision lists this as a wall. | ChatGPT, Gemini, Claude all have free tiers that just work | M-L | Card it. Define "good enough and free" (free hosted model or small local model) and make first run offer it as the default path. |
| 5 | G112 | One person, mostly AI-written (idea only) | About 75% of changes come from one identity. If that person stops, the product stops. | OpenCode and Hermes have foundations or companies | XL | Destin's call, not a build item. Needs a card for co-maintainers, review depth and succession. |
| 6 | G62 | No warning when another chat or program changed your files | Two chats on one folder silently overwrite each other. | Nobody ships it; Claude Code users have asked for it | M | Card it. A cheap, visible, market-first safety feature; the app already watches folders. |
| 7 | G12, G13 | Cannot branch/rewind a chat or edit an earlier message | A wrong turn cannot be undone; you restart. | Pi (best design), Claude Code, ChatGPT | M-L / M | Card both together (G13 is the simple half). Start with "edit and resend". |
| 8 | G74 | No history or restore for instruction files, memory and skills | Edits to your rules or skills are permanent. | Hermes | M | Card it. It is the prerequisite for memory (G35) and learning skills (G50). |
| 9 | G78, G14 | No "take all my data" bundle; no single-chat export | Your files are open but scattered over several folders and a hidden repo. | Market is thin; chance to lead | S-M / S | Card both. Cheap proof of "own your data". Export-one-chat is days of work. |
| 10 | G87 | No second check on risky actions | Full auto relies on the assistant not being tricked. | Claude Code auto mode, Codex | M-L | Card it after the sandbox decision (G80); the two together form the real safety story. |
| 11 | G95 | No outside security review | Fix target is 30 days "at hobby scale"; many remote-exposed commands were never all reviewed. | Larger vendors run bounties | M | Do before any wider launch. |
| 12 | G56 | No import from other assistants | Nothing moves in. ChatGPT's Custom GPTs retire **Dec 11**, a week away, so people are looking for a new home. | Gemini, Hermes | M | Time-sensitive. If you want the moment, a "bring your instructions as a skill" import is the smallest version. |
| 13 | G60 | Claude Code write guard never protects (see section 5) | Users believe a guard stops chats overwriting each other. It does not, and never covered project files. | n/a | S | Either wire it up properly (and widen to project files) or stop claiming it. G62 is the real fix. |
| 14 | G92 | Telemetry is on by default | One daily ping; opt-out exists and a privacy policy was rewritten. | T3 Code's scandal is the warning | S | A visible first-run choice. Small cost, fits the brand. Trade-off: fewer numbers for you. |
| 15 | G94 | No age gate beyond a 13+ clause | Students are in the target audience; Full auto and the marketplace are open to all. | ChatGPT age prediction and parental controls | M-L | Legal question first; talk to the company's advisers. |
| 16 | G38 | Skills only partly honoured in Native (idea only) | A skill that says "only use these tools" or "do not run automatically" is ignored. Also a safety hole. | Claude Code, Codex, Copilot | S-M | Card it. Small and fixes a trust problem. |
| 17 | G48 | Web search falls back to DuckDuckGo with no key | Answers are worse for users without a search key; first run never asks. | Claude, ChatGPT, Gemini | S-M | Card it; ask or bundle a better default. |
| 18 | G21 | Side panel is not a shared canvas | The assistant cannot open a live document you edit back and forth. | Claude artifacts, ChatGPT canvas | M | Decide whether wanted; Office comments cover part. |
| 19 | G24 | No first-class phone camera capture | Photos go through the file chooser. | Every mobile assistant | S | Easy win once the iPhone and Android work settles. |
| 20 | G09 | No script or shortcut entry | Nothing outside the app can start a task. | Claude Code, Codex | M | Low for the target user; base for future shortcuts. Defer. |
| 21 | G16, G17, G32, G93, G02 | Share chat by link; split view; live camera/screen to assistant; admin controls for families/teams; 32-bit Android | Not available. | Amp; Antigravity; ChatGPT/Gemini; Claude Code; mainstream apps | M-L each | Low impact for the target user. Candidates to consciously decide against or defer (see section 7). |
| 22 | G40, G70 | CC panels not clickable; home events as triggers (idea only) | CC rewind-style panels unreachable; nothing reacts to your home devices. | Claude Code; Hermes | S-M / L | G40: low (earlier call was "minor"). G70 needs triggers (G66) first. |

### Parked ideas that carry high impact

These have a card, but the card is only an idea. Nothing is designed or built. They deserve a decision on priority, not just a place on the board.

| ID | Gap | Impact | Size | Where it sits | Note |
|---|---|---|---|---|---|
| G80 | No sandbox; Full auto gives the assistant your whole account | High | XL | Card 63i; a decision between "sandbox" and "work on a copy" is owed by Destin | The largest safety gap. Several other gaps (G44, G53, G42) wait on it. |
| G35 | No long-term memory in Native | High | M-L | Card 63 (P3) | Behind several earlier steps in the recorded order. |
| G71-G73 | No undo of file changes, no change receipt, history invisible | High | M-L | Card 197 (idea); Pages has it on a branch | The top fear for non-developers. Pages will get it; ordinary projects will not. |
| G66, G67 | No triggers; nothing runs when the computer is off | High | L / XL | Card 61, card 64b | Mesh super-host (G68) is the vision-consistent route. |
| G05 | Phone reaches computer only through Tailscale | High | L | Card 119 (idea, P3) | Mesh does not close this (it syncs; it does not remote-control). |
| G08, G28 | Chat-app bots; live two-way voice | High | L / L-XL | Cards 86f/206; 272 | Only one-way result delivery is recorded for bots. |
| G26 | First run should end with you building something | High | M | Cards 214, 86e (adjacent) | The core vision idea has no card of its own. |
| G86 | No Native folder-trust prompt; documents not treated as untrusted | High | S-M | Card 277 (skills only) | Most competitor flaws came from files in a project steering the assistant. |
| G85 | A paired phone can switch a chat to Full auto | High if remote on | S | Card 276 (parked) | Small fix: ask on the computer, or block from phone. |
| G97 | CC works by reading a terminal screen | High | L | Card 12; three daily checks | Checks only detect a break, they do not prevent one. |
| G115 | No revenue model | High (long term) | XL | Mentioned in Mesh deck | No card. |
| G15 | Cannot delete a chat | Med-High | M | Card 71 (dependency note) | Must also remove synced copies and backups. |

---

## 3. Already in flight: large efforts and which gaps each closes

Nearly every effort below is **unmerged**. "Closes" means closes fully; "helps" means partly.

| Effort | Where (branch) | State | Closes / helps | Not closed |
|---|---|---|---|---|
| **Mesh** (card 64): devices stay in step through a relay or a home machine | `session/64-mesh-sync-build`: app 269 commits, 228 files; workspace 132; relay server 14 | Nearly done, final integration, active today | Closes G75 (chat sync without GitHub). Helps G63, G68, G76, G77, G79, G114 | G05 (phone control), G73 (it explicitly builds no history screen), mid-turn handoff, relay sign-in rule unsettled |
| **Pages finish + automations** (cards 90, 61, 202-204) | `session/90-pages-finish` in app (74), workspace (89) and marketplace (8) | Steps 1-4 built, checks pass; sharing still design | Helps G65 (schedules), G55 (versions), G18, G72 (Pages only), G54, G07 | Automations run only while the app is open and touch only linked pages; sharing (step 6) is design only |
| **iPhone app** (card 89) | `session/89-iphone-app`: app 29 commits | Builds in a cloud simulator; not on a real iPhone | Helps G01 | Blocked on Destin: the app does not exist in App Store Connect and Apple credentials are not set. Needs Mesh for pairing. No iPad. |
| **Read-aloud and pictures** (card 267) | `session/267-media-creation` | Prototype behind a practice switch | Helps G27, G29, G31 | Real speech engine; live voice (G28) is separate |
| **Test-suite rethink** (cards 13, 18, 29) | `session/test-suite-rethink`: app 119 commits, 396 files | Nearly done | Closes G100; helps G96 | Real phone and Claude Code upgrade tests |
| **Notifications** (card 232) | `session/user-notify` | Paused; "assistant decides when ready" rejected, redesign pending | Helps G23, G18, G69 a little | Desktop OS pop-ups are not in this branch at all |
| **Project skills and tools** (card 75) | `session/plugin-project-controls`: 21 commits, last touched 09-24 | "Built, accepted, awaiting merge" yet card says UI to be redone | Closes none of the 117 directly; supports G46, G57 | Stale; conflicts likely |
| **Helper plans / workflow builder** (cards 74, 70) | `feat/specialists-plans-ui`: 140 commits; ~1,430 commits behind, ~40 conflicts | Built, but Destin folded it into a workflow builder; never answered rev 3 | Helps G34, G20 | Waits on Destin |
| **Marketplace rebuild** (cards 244, 245, 202) | `session/marketplace-update-faults` | Design only, no code | Would close G52, G53, G54 | Enforcing limits depends on a sandbox (G80) |
| **Phone layout** (card 235) | `session/narrow-screen-proposals` | Decided, workbench only, parked 11-19 | Helps G06, G07 | Real app unchanged |
| **Local engine hardening** (card 226) | `session/local-model-hardening` | Done, awaiting merge | Helps G104, G51 | Phone local models |
| **Android fixes** (card 213) | `session/android-ux-test` (card says unmerged; not found on origin) | Release-blocker fixes, tested on Destin's phone | Helps G07, G98 | Verify where the work lives |
| **Google files** (card 155) | `session/155-google-files` | Code backup, paused | Would help G58 | Blocked on Destin: own sign-in vs rclone |
| **Backup UI fixes** (no card) | `session/backup-fixes-2026-11-18`: 22 commits | Nearly done | Touches G77 area | Has no card |

**Risk: too much finished work sits unmerged, and it overlaps.**
- 84 unmerged branches across 6 repositories (35 in the app). Five large efforts (Mesh, helper plans, test rethink, Pages, iPhone) together hold roughly 630 commits of app code.
- **Mesh, iPhone and Pages all edit the same app code.** The iPhone app needs Mesh for pairing. The Pages branch must merge in three repositories at once (app, workspace, marketplace plugin versions).
- Shared files such as `line-budgets.json`, `knip-baseline.json`, `docs/MAP.md` and `docs/wrap-ups.md` are touched by most branches, so every merge makes the next one harder.
- Two competing "automation" designs: Pages automations (built) and the workflow builder (design). Both claim card 61.
- The longer a branch waits, the costlier it is. The helper-plans branch is already 1,430 commits behind with about 40 conflicts, and may need rebuilding rather than merging.
- Users get none of this. Fixes still outnumber features about 2 to 1 since September, and the vision treats reliability as the price of admission.

---

## 4. Full gap table

Status words: On master, Built not merged, Underway, Designing, Planned, Parked, Blocked, Decided against, Idea only (vision tag, no card), Unconsidered. Coverage: Full / Partial / None, meaning how much of the gap the tracked work would close. "On master (partly)" cases are noted under "what remains".

### 1. Surfaces and distribution

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G01 | No iPhone/iPad app | High | XL | Underway | Partial | Card 89; branch session/89-iphone-app (29 commits) | Real iPhone test; App Store Connect app and Apple credentials (Destin); iPad; Mesh pairing |
| G02 | Android: 64-bit ARM phones, Android 9+ only | Low-Med | M | Unconsidered | None | none | Whether to widen device support |
| G03 | Android never updates itself | High | M | Blocked | Partial | Cards 1 (P6), 31, 219; doc auto-updates-design | Waits on Destin's Play-timing call; no stop-gap for security fixes (card 219: no separate security release) |
| G04 | Desktop only via direct download; signing | Med | M | Blocked | Partial | Cards 28 (merged), 186 (AUR blocked), 183 | Mac signing done but not in a public release; no winget/Homebrew/Flathub/stores |
| G05 | Phone reaches computer only through Tailscale | High | L | Parked | Partial | Card 119 (idea, P3); Mesh docs | No design; Mesh relay is for sync, not remote control |
| G06 | Phone/browser remote screens cut down | Med-High | M-L | Planned | Partial | Cards 205 (merged), 87a, 112, 117, 118 | Live browser view, git, buddy, Office, voice in browser; parts wait on card 115 or Destin decisions |
| G07 | Android parity holes | Med | M | Planned | Partial | Cards 1 (P4), 177, 203; session/90-pages-finish | Browser, PDF reading, Office on phone have no build; Local-models dead end looks fixed on master (verify) |
| G08 | No chat-app bots (Telegram, WhatsApp, Slack...) | High | L | Parked | Partial | Cards 86f, 206 | Two-way chat from a messenger is on no card |
| G09 | No script/headless/API entry | Med | M | Unconsidered | None | none | Whole idea |
| G10 | No zero-setup start without a subscription | High | M-L | Idea only | Partial | Vision tag yours.model.free (no card) | No card for a free hosted start or no-key first run |

### 2. Conversations and everyday experience

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G11 | Chat search covers titles/tags, not message text | High | M | Planned | Partial | Card 3; spec chat-search-design phase 3 | Unbuilt, P3 priority; mobile not covered |
| G12 | Cannot branch or rewind a chat | Med-High | M-L | Unconsidered | None | none | Whole idea |
| G13 | Cannot edit an earlier message and resend | Med | M | Unconsidered | None | none | Whole idea |
| G14 | No export of a single chat | Med | S | Unconsidered | None | none | Whole idea |
| G15 | Cannot delete a chat | Med-High | M | Parked | Partial | Card 71 (dependency note only) | No card of its own; must also remove synced copies and backups |
| G16 | Cannot share a chat by link | Low-Med | M | Unconsidered | None | none | Whole idea (Pages sharing exists separately) |
| G17 | No split view in one window | Low-Med | M | Unconsidered | None | none | Whole idea (drag chat to new window shipped, card 142) |
| G18 | No mission-control overview | Med | M | Underway | Partial | Card 61; automations view on session/90-pages-finish | Covers scheduled jobs only, not all chats and helpers |
| G19 | No private/temporary chat | Med | S-M | Planned | Partial | Cards 57, 198 | Neither says 'not saved, not synced' |
| G20 | Reviewable work products (plans, before/after) | High | M-L | Planned | Partial | Card 74; feat/specialists-plans-ui; doc comments (cards 39, 207) | Plan card built but unmerged and folded into workflow builder; no screenshots/before-after |
| G21 | Side panel is a viewer, not a shared canvas | Med | M | Unconsidered | None | Only a 2026-09-27 Office design option | Whether a live shared document is wanted |
| G22 | Cost/usage not clearly shown, no budget cap | Med-High | S-M | Planned | Partial | Cards 231 (parked 11-19), 63e, 61 | Usage screen never built; no global cap; Android excluded |
| G23 | No desktop pop-up notifications | Med | S | Planned | Partial | Cards 240, 242, 232; session/user-notify (paused) | Confirmed: no OS pop-ups on master; current work is in-chat cards only |
| G24 | No phone camera capture | Low-Med | S | Unconsidered | None | none | Whole idea |
| G25 | No shared/team spaces | Med | L-XL | Parked | Partial | Cards 86a, 202, 90 step 6 | Shared projects/chats; only documents and Pages considered |
| G26 | First run should end with building something | High for the vision, unproven for retention | M | Parked | Partial | Cards 214, 86e (adjacent) | The 'you can change this app' walkthrough is on no card |

### 3. Voice and media

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G27 | No read-aloud button | Med | M | Designing | Partial | Card 267; session/267-media-creation (prototype) | Real speech engine and settings |
| G28 | No live two-way voice | High | L-XL | Parked | Full | Card 272 (idea) | No design or code |
| G29 | No image generation | Med | M | Planned | Partial | Card 267 (images first); GitHub #698 | Nothing built |
| G30 | Dictation limits | Med | M | Blocked | Partial | Cards 117, 145b, 215 | Browser mic waits on card 115; languages and re-transcription speed uncarded |
| G31 | Fully on-device voice loop | Med-High | L | Parked | Partial | Card 272 step 1; vision tags | 'Nothing leaves device' not a stated goal; needs G27/G28 |
| G32 | Assistant cannot see your camera/screen live | Low-Med | L | Unconsidered | None | Card 160 is adjacent only | Whole idea |

### 4. Agent tools and runtime

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G33 | Native runs tool calls one at a time | High | M | Unconsidered | None | none | Whole idea |
| G34 | No plan mode in Native | Med-High | M | Built, not merged | Partial | Card 74; feat/specialists-plans-ui | Built plan is multi-helper; plain 'show plan first' chat not built; awaits rev-3 answer |
| G35 | No long-term memory in Native | High | M-L | Parked | Partial | Card 63g/j; agent-platform spec step 5 | No design; sits behind earlier steps |
| G36 | Native plug-ins: no sign-in flow, no SSE; standard changed 2026-07-28 | High | M | Unconsidered | None | Card 59 (settings screen only) | Whole item; card 155 routes around it for Google only |
| G37 | Interactive plug-in screens (MCP Apps) | Med | L | Planned | Full | Card 296 (explore) | Nothing built |
| G38 | Skills only partly honoured in Native | Med | S-M | Idea only | Partial | Vision tag chat.steer.skills (no card) | allowed-tools, no-auto-run, separate context ignored (also a safety hole) |
| G39 | No user hooks in Native | Low-Med | M | Parked | Full | Card 63b, 63d, 19 | Plain-language rules screen not mentioned |
| G40 | Native slash commands minimal; CC panels not clickable | Low-Med | S-M | Idea only | Partial | Vision tag chat.steer.skills; card 12a | CC panels like rewind not drawn; earlier call: minor |
| G41 | Helpers: 4 at once, one writer | Low-Med | M | Parked | Partial | Cards 199, 70, 72 | Parallel writers need isolated copies (G59) |
| G42 | No computer use | Med-High for "replaces, not just assists" | XL | Parked | Partial | Card 160 (revisit 2027) | Safety design; needs sandbox first |
| G43 | Browser automation desktop-only/partial | Med-High | M-L | Planned | Partial | Card 87 (eight follow-ups), 205 (merged) | Phone live view; no cloud browser |
| G44 | No safe place to run code | Med | L | Parked | Partial | Card 63i; investigation native-skip-permissions | No design pass done; same decision as G80 |
| G45 | Cannot switch engine mid-chat | Med | L | Parked | Partial | Card 164 (explore) | Everything |
| G46 | Two engines differ; user must choose | High | M-L | Planned | Partial | Cards 59, 77, 57; tag chat.harness.parity | Nothing guides or chooses the engine for the user |
| G47 | Run other companies' agents as engines | Low-Med now | L | Parked | Partial | Card 63h; Codex spec (parked) | No registry of agents; ADR 006 rejects embedding as main route only |
| G48 | Web search falls back to DuckDuckGo | Low-Med | S-M | Unconsidered | None | none | Search quality, first-run key prompt |
| G49 | Turn model test lab into a 'which model' guide | Med | M | Planned | Partial | Cards 47, 262; model-picker-tags design | Lab results not shown to users |
| G50 | Assistant that learns (self-written skills) | Med | L | Parked | Partial | Card 63g/j, 52a | Self-written skills with rollback: nothing; needs G74 |
| G51 | Native context edge cases | Med | S-M | Planned | Partial | Cards 176 (PR #756 landed), 69 | Learning real size of unknown models; size box |

### 5. Extensibility and ecosystem

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G52 | Marketplace trust is thin | High | M-L | Designing | Partial | Branch marketplace-update-faults (design); cards 244, 245; off-switch shipped (#718) | Design only: no code, no signing, badge decision open |
| G53 | 'What this can do' labels are not limits | Med-High | L | Designing | Partial | Same marketplace design | Labels shown and re-asked on change but not enforced; depends on G80 |
| G54 | Publishing/sharing needs GitHub | High for the vision | M-L | Designing | Partial | Card 202; marketplace design; Mesh | Pages publish without GitHub still follow-up; backup still offers GitHub |
| G55 | Pages: shareable, forkable, versioned | High | M-L | Underway | Partial | Card 90; session/90-pages-finish | Versions built, unmerged, one computer only; sharing design only |
| G56 | Import from other assistants | Med | M | Unconsidered | None | none | Whole idea; ChatGPT Custom GPTs retire Dec 11 |
| G57 | Skill folders differ across tools | Low | S | Planned | Partial | Card 77, 75 | Only Claude Code side planned |
| G58 | One-click connectors (Gmail, Calendar, Drive...) | High | M-L | Blocked | Partial | Cards 155-159 (paused), 59 | Blocked on Destin: own Google sign-in vs rclone; nothing for Notion/Slack |

### 6. Multi-agent and concurrency

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G59 | No per-chat isolated working copy | Med-High | M-L | Parked | Partial | Cards 197, 198, 63i | Everything; plain-words 'work on a copy' not designed |
| G60 | CC write guard never actually protects (verified) | Med | S | Unconsidered | None | none (coordinator verification) | Script blocks but never runs: needs a registry file nothing writes; covers settings files only, not project files |
| G61 | Native edit protection has holes | Low-Med | S-M | Planned | Partial | Cards 287, 288 | Native Edit/Write tools not named; shell bypass |
| G62 | Warn when another chat/program changed your files | Med-High | M | Unconsidered | None | Card 34 (Office only) | Whole warning |
| G63 | Handoff depends on server, GitHub, internet | Med | M | Built, not merged | Partial | Card 64; Mesh branches (app, workspace, relay) | Mid-turn move still dropped by design; relay still a YouCoded server |
| G64 | Browser logins/MCP shared across chats | Low-Med | S-M | Parked | Partial | Card 87e | MCP identity per chat not mentioned |

### 7. Automation and always-on

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G65 | No scheduled tasks | High | M-L | Built, not merged | Partial | Card 61; session/90-pages-finish | Runs only while app open; linked pages only; general inbox jobs need connectors |
| G66 | No triggers (email, webhook, calendar) | High | L | Parked | Partial | Card 61 (page-fired events only) | External triggers on no card |
| G67 | Nothing runs while computer is off | High for consumers | XL | Parked | Partial | Cards 64b, 253, 119 | No design for hosted runs; super-host covers users with spare device |
| G68 | Mesh super-host runs scheduled work | High | XL | Underway | Partial | Mesh design; headless code on branch | Choosing device, avoiding duplicate runs undesigned |
| G69 | Proactive assistant (messages you first) | Med-High | L | Parked | Partial | Cards 86f, 206, 242, 232 | Nothing designed |
| G70 | Home/device events as triggers | Med | L | Idea only | Partial | Vision tags pages.connect.* | Needs G66 |

### 8. History, undo and data

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G71 | No undo of assistant's file changes | High | M-L | Parked | Partial | Card 197 (idea) | No work done; CC rewind never checked |
| G72 | 'What changed' receipt + Put it back | High | L | Parked | Partial | Pages versions (branch); card 197 | Ordinary project files and shell changes |
| G73 | Saved history is invisible | High | M | Parked | Partial | Card 197; Mesh design says no browsing screen | A screen to browse it |
| G74 | Version history for instructions/memory/skills | Med-High | M | Unconsidered | None | Adjacent: card 52a | Whole idea (prerequisite for memory) |
| G75 | Chat sync needs GitHub | High | L | Built, not merged | Partial | Card 64; Mesh branches | Relay sign-in unsettled; GitHub sync stays until new backup |
| G76 | Sync conflicts hand-fixed; huge chats never sync | Med | M | Underway | Partial | Cards 121, 243, 98; Mesh design | Plain-file conflict copies remain; 50 MB message |
| G77 | Retention and backups quiet and uneven | Med | S | Designing | Partial | Mesh design 2.2; card 241 | Settings screen; Native never prunes |
| G78 | 'Take all my data' bundle | Med-High as proof of the "own your data" claim | S-M | Unconsidered | None | Adjacent: card 241 | Whole idea |
| G79 | Run your own storage/sync server | Med | XL | Underway | Partial | Mesh design (super-host); card 253 | Self-run relay ruled out; storage beyond chats |

### 9. Safety and security

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G80 | No OS sandbox; Full auto exposes whole account | High | XL | Parked | Partial | Card 63i; spec decision owed; card 283 | Decision owed: sandbox vs scratch copy; nothing built |
| G81 | No network limits on shell | High | M-L | On master | Partial | Commit 4aebbb483 | Only web-visit tool asks in Ask-first mode; shell/curl open |
| G82 | Shell inherits all environment keys | Med-High | S | Parked | Partial | Audit F-08 (rated LOW), no card | No card, no fix |
| G83 | Shell safety rules are text matching | Med-High | M | Parked | Partial | Audit item 9; deck Q-3, Q-4 | Real fix is G80 |
| G84 | Reads outside project free in every mode | Med | S-M | Decided against | Full | Deck Q-2 (keep) | Optional: plain-words disclosure |
| G85 | Paired phone can set Full auto; short passwords | High if remote is on | S | Parked | Partial | Card 276 (parked); password min 8 on master | Mode switch from phone not blocked |
| G86 | Local files/AGENTS.md not treated as untrusted; no folder trust | High | S-M | Parked | Partial | Card 277 (skills only) | Native folder-trust prompt; documents/PDFs |
| G87 | No second check on risky actions | Med-High | M-L | Unconsidered | None | none | Whole idea |
| G88 | CC chats start in auto mode | Med | S | Decided against | Partial | claude-start-mode.ts (2026-11-09) | Plain-words explainer |
| G89 | Weak page-security policy | Med | M | Planned | Partial | Card 217 (Destin said yes) | Design review not started |
| G90 | Pages run programs with full access, bank, camera | Med-High | M-L | Designing | Partial | Card 90 step 6; card 217; boundary doc | Trust model for shared pages |
| G91 | GitHub token may fall back to a plain file | Low-Med | S | Parked | Partial | Private review folder only | No card |
| G92 | Telemetry on by default | Med | S | Unconsidered | None | Adjacent: opt-out exists, policy rewritten (#717) | Visible first-run choice or default off |
| G93 | No admin/policy controls | Low-Med now | L | Unconsidered | None | none | Whole idea |
| G94 | No age gate | Med | M-L | Unconsidered | None | TERMS 13+ only | Whole idea |
| G95 | No outside security review or bounty | Med-High | M | Unconsidered | None | Internal reviews only | External reviewer; unchecked 'not reviewed' list |

### 10. Reliability, parity and performance

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G96 | Product still stabilising | High | L (ongoing) | Underway | Partial | Cards 93, 292, 13, 109; session/test-suite-rethink | No owner for fix-to-feature ratio or release-quality target |
| G97 | CC runtime reads a terminal screen | High | L | Parked | Partial | Card 12; three drift-check workflows | Checks only detect breakage; no move to structured protocol |
| G98 | Android carries a whole Node runtime | High for phone users | L | Underway | Partial | Cards 1, 219, 109, 96 | Real-phone battery/background not verified |
| G99 | Core code size/speed risk | Med | L | Planned | Partial | Plan simplification-phases (phase 5 on hold); card 93 | Phase 5 not resumed |
| G100 | End-to-end testing thin | Med | L | Built, not merged | Partial | session/test-suite-rethink; cards 13, 18, 29 | Real phone and Claude Code upgrade tests; Windows/Mac runs |
| G101 | Docs contradict code | Low-Med | S | Parked | Partial | Cards 19, 290, 291; private review app-docs.md | native-runtime.md and others not fixed |
| G102 | Updates can interrupt work; version mismatch | Med | M | On master | Partial | Card 183; PROTOCOL_VERSION | Mismatch warning unverified; review findings uncarded |
| G103 | Prompt cache may not be live | Low-Med | S-M | Planned | Partial | Card 69; cache-reuse-measured | OpenRouter misses; model switch re-reads |
| G104 | Local models limited | Med | M-L | Planned | Partial | Cards 262, 300, 299, 226, 45 | Phone local models not planned |
| G105 | Do tabs reopen after a crash? | Low-Med | S | On master | Full | Card 163 (shipped 2026-10-20) | Answered yes; repair branch unmerged |

### 11. Accessibility and languages

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G106 | English only | High for global reach and for "everyone" | L-XL | Unconsidered | None | none | Everything |
| G107 | Partial accessibility | Med-High | M-L | Planned | Partial | Card 135 (keyboard, contrast) | Screen-reader testing, high contrast, canvas terminal |
| G108 | Contrast check in theme builder/marketplace | Med | S-M | Underway | Partial | Card 135 (PR #755) | Check inside builder and listing |
| G109 | No shortcut cheat sheet | Low-Med | S | On master | Partial | SettingsPanel popup; #347 | Discoverability; keyboard-only audit |

### 12. Dependencies and sustainability

| ID | Gap | Impact | Size | Status | Coverage | Where tracked | What remains |
|---|---|---|---|---|---|---|---|
| G110 | CC runtime depends on Anthropic's terms | High | S (ask) / outcome unknown | Blocked | Partial | Card 1; docs/android-redistribution.md | Company must accept terms; no written confirmation asked |
| G111 | ChatGPT sign-in uses unpublished route | Med-High | S-M ongoing | On master | Partial | Kill switch; chatgpt-route-watch.yml | No plan B |
| G112 | One person, mostly AI-written | High | XL | Idea only | Partial | VISION pillar 6; card 185; parked post | No succession or contributor plan |
| G113 | Android release paperwork unfinished | High | M | Underway | Partial | docs/android-redistribution.md; NOTICE | Legal clearance; real source archive; 'available' claim; no owning card |
| G114 | Hosted services and GitHub single points of failure | Med-High | M | Underway | Partial | Mesh branches (relay open source) | GitHub dependence for updates/marketplace; outage behaviour |
| G115 | No revenue model | High long-term | XL (strategy) | Parked | Partial | Mesh deck 12; LLC guide; card 31 | No plan or card |
| G116 | Vendor churn needs a routine | Med | S (process) | Underway | Partial | Card 299; watch workflows on master | Scheduled human review of standards/terms |
| G117 | Third-party bundles not fully licence-reviewed | Low-Med | S | On master | Partial | docs/office.md; Office add-on notices | Verify add-on ships notices; x2t licence |

---

## 5. Corrections to the earlier comparison report, and recorded owner decisions

### Audit verdicts that were wrong or are now stale

| ID | Earlier report said | What is true now | Source |
|---|---|---|---|
| G01 | iPhone app: no Swift code, no Xcode project | True on master only. A native iPhone app with a cloud build and TestFlight setup exists on a branch. | Card 89 |
| G04 | Signing messages inconsistent | Mac signing and notarization is merged and verified for both Mac chips; Windows is signed. Not yet in a public release. | Card 28 |
| G06 | Cannot approve a browser purchase from the phone | Fixed: browser approval cards now reach the phone (not yet tried on a real phone). | Card 205 |
| G07 | Phone shows a Local models page that cannot work | Looks fixed on master (code comment confirms the page is hidden on Android). Verify on a phone build. | Card 177 |
| G43 | Phone cannot take part in browser approvals | Partly narrowed by card 205. | Card 205 |
| G51 | Too-long errors Summarize cannot fix | Part fixed (PR #756): other wordings now offer Summarize. | Card 176 |
| G55 | No page sharing and no visible history | Version history is built on a branch (unmerged); sharing is still design. | session/90-pages-finish |
| G60 | Write guard installed everywhere but can never block | The script does block (`exit 2`) when it fires, **but it only acts if `~/.claude/.write-registry.json` exists, and nothing in the app on master writes that file, so in practice it never blocks.** It also only ever covered settings-type files, not users' project files. Neither "cannot ever block" nor "it blocks" is the full answer. Counted as a real, unplanned gap. | Coordinator check of `write-guard.sh` lines 12, 57-59 |
| G81 | Only secret paths trigger a warning | Web-visit tool now asks before each new site in Ask-first mode. Shell commands (curl, python) still have no network limit. | Commit 4aebbb483 |
| G82 | Medium-High | The source audit itself rated it LOW (keys are encrypted at rest). No card either way. | Audit F-08 |
| G85 | Short passwords accepted | Minimum is now 8 characters (Destin chose 8; 12 was recommended), with lockout and 90-day phone expiry. The "paired phone can switch to Full auto" half is still open. | remote-config.ts; card 216 |
| G92 | Telemetry on by default, trust issue | An opt-out switch, a damaged-file-means-off rule and a rewritten privacy policy already exist. A first-run choice does not. | Card 211; #717 |
| G97 | Daily tests only detect breakage | Three daily drift checks exist (popup, send, startup). Still detect only. | Workflows on master |
| G98 | Start-up never measured | Android launch was measured and improved (1.86 s to 1.53 s). Battery and background behaviour still unverified. | Card 109 |
| G102 | Updates can interrupt work | Update installs on quit with a "Restart to update" button, not mid-work. Mismatch warning between phone and desktop unverified. | Card 183 |
| G103 | Prompt cache may not be live | It is live and measured (misses: ChatGPT 4%, Anthropic 1%, OpenRouter 18%). | Cache-reuse investigation |
| G105 | Unknown: do tabs reopen after a crash? | Yes, shipped 2026-10-20. A repair of half-saved tool calls is unmerged. | Card 163 |
| G109 | No shortcut cheat sheet | A Keyboard Shortcuts popup exists in Settings. Hard to discover, but not absent. | SettingsPanel.tsx |
| G111 | Unpublished route, risk | Kill switch and a route-watch check already exist; no plan B. | Workflows on master |
| G113 | Paperwork unfinished | Tooling and notices exist; legal sign-off and a real source archive do not. No card owns it. | android-redistribution.md |
| G114 | Hub source not in audit | The relay server is open source in the marketplace repository. A self-run relay was explicitly dropped; self-hosting means a home super-host. | Mesh design |
| G117 | Office add-on not licence-reviewed | It ships as a separate add-on with its own licence and notice (design); verifying the add-on repo is still open. | docs/office.md |
| G23 | Doubt whether desktop pop-ups exist | Confirmed absent on master. | `new Notification` not found |

### Recorded owner decisions, presented neutrally

| ID | Decision | Date and place | What stays open |
|---|---|---|---|
| G84 | Keep reading files outside the project free in every mode ("Keep as today"). | Security deck Q-2, 2026-10-31 | Whether to tell users in plain words |
| G88 | Claude Code chats should always start in auto mode unless the user switches to bypass. | claude-start-mode.ts, 2026-11-09 | A plain-words explanation of "auto" |

Other recorded decisions that shape gaps (not formal "decided against"): password minimum 8 not 12; phones expire after 90 days; Android access stays Tailscale-only (Q-7); no self-run relay (Mesh D8 Q-4); Google Play "isn't priority" (2026-10-01); no Android work on usage stats; Destin parked usage stats, narrow-screen build and the "given" pop-up follow-ups on 2026-11-19; the Replace/Append queue edit was rejected; phone terminal direct typing was reverted; Gmail reading will not be paid for through Google's yearly review.

---

## 6. Project-hygiene findings

**Cards whose stage contradicts their text**
- Stage "merged" but the card lists open work or an unmerged branch: 2, 7, 17, 20, 21, 40, 43, 85, 93, 110, 143, 146, 163, 175, 190, 193, 212, 213, 223, 226, 246, 247, 251, 261. (Card 213 is a release blocker; card 226 is "done, awaiting merge".)
- Stage "merged" but progress text still says "nothing yet": 153, 172, 191, 207, 215, 224, 236, 278, 297. Card 172 is the weakest (text says planned, not authorised).
- Stage "build" with nothing recorded: 283, 284, 294. Card 232 says build in progress while its own plan is paused and the branch is "reference only".
- Card 64 is still "explore / design only", but a 269-commit build branch (`session/64-mesh-sync-build`) is active and not named on it.
- Cards naming branches that are no longer on the remote, so "not merged" statements may be stale, or work may be lost: 4, 7, 17, 40, 57, 62, 79, 93, 112, 113, 146 and `security-server-batch` named on 43, 124, 223. The fake-win games fix (card 43) and the sync impersonation fix (card 124) point at that gone branch.

**Vision map**
- 141 vision tags are defined; **84 have no card** and 57 have one.
- **39 tags** are used by cards but defined nowhere on the vision map.
- **117 of about 234 cards carry no vision tag** at all.
- Whole stated ambitions with no card: most of Social, most of the marketplace's publish and fork side, Pages basics (theme following, setup walkthrough), "a free good-enough model", signed Windows installs, offline use, saved agent recipes.

**Branches**
- 84 unmerged branches: workspace 41, app 35, marketplace 4, themes 2, admin 2.
- About 15 are one-commit "save everything" backups from the 2026-10-21 and 2026-11-09 clean-ups, to confirm and close (nothing should be deleted without your OK): `sync-safety-audit-20260908`, `onedrive-no-auto-download` (both repos), `files-drawer-honesty`, `marketing-ads`, two `backup/*`, `engine-163-69`, `master-plan-20261006`, `specialists-plans-wrapup`, `93-list-stream-fix`, `cc-reliability-options`, `29-android-build-bench`, `release-1-3-1-android-licensing`, `11-claude-direct-controls`, `148-harness-performance-lab`, `163-crash-resume-repair`. Content may be partly real work.
- Duplicates or successors: `mesh-sync-design` vs `64-mesh-sync-build`; `marketing-suite` vs `campaign-2026-11`; `29-ci-fastpaths` vs `test-suite-rethink`; `user-notify` vs `232-notifications-design`; `engine-163-69` vs `163-crash-resume-repair`; `90-pages-finish` and `marketplace-update-faults` both claim card 202.
- Likely merge conflicts: the shared budget and baseline files, three workflow edits (test rethink, CI fast paths, iPhone build, dependency bumps), docs index files. An Android Gradle bump (to 9.5.1) is a major change and stale against its grouped sibling.
- Four efforts with no card: marketing suite, backup fixes, Claude Code workflows messaging, discoverability.
- Design documents for Mesh, Pages finish, marketplace and design-guidance live only on branches, so anyone reading master cannot see them.

**Gaps that rest only on a private review folder** (`~/Documents/youcoded-review-2026-11-18`) or an archived finding, with no card: G91 (token fallback), G82 (shell keys), G101 (docs drift), G83's low rating, the "not reviewed" security list behind G95, and the update findings behind G102. If that folder is lost, so is the evidence.

**Other**
- Ten decisions are still owed by Destin in the 2026-09-01 platform spec (unit of organisation for automations, meaning of "assistant", order of the two work tracks, sandbox vs scratch copy, Codex as engine, and others). Several gaps wait on these.
- The roadmap file was retired 2026-10-15 into cards; no document ranks the vision pillars.

---

## 7. Suggested order of attack

**A. Finish and merge what is already built (biggest user gain, lowest new risk)**
1. **Test-suite rethink first.** It blocks releases that fail on a real packaged app, so the big merges after it are safer.
2. **Mesh.** Closes the GitHub-wall gap for chats, and iPhone, backup and the home-machine idea all depend on it. Settle the relay sign-in rule first.
3. **Pages finish + automations.** Merge all three repositories together. Decide scope: automations only run while the app is open.
4. **Android fixes (card 213) and local engine hardening (card 226)**: already done, waiting.
5. **iPhone app** once Destin creates the App Store Connect app and credentials.
6. Decide the fate of the helper-plans and project-skills branches now: both are old and conflicting, and probably need rebuilding.

**B. Small, cheap fixes worth a card each (days, not weeks)**
G85 block Full auto from a phone; G82 hide keys from the shell; G60 fix or stop claiming the write guard; G91 token storage; G92 first-run telemetry choice; G88 and G84 plain-words explainers; G14 export a chat; G15 delete a chat; G24 camera; G38 skills honoured; ask Anthropic for written confirmation about running Claude Code inside the product (G110, the whole Claude plan option rests on it); G113 give the Android legal clearance an owner; G03 an interim plan for Android security updates.

**C. Newly card these (higher effort, high impact)**
G33 parallel tool calls; G36 plug-in sign-in; G10 a free start; G62 file-change warning; G12 and G13; G74 and G78; G87; G95; G106 decide the approach; G56 if Dec 11 matters to you.

**D. Decisions only you can make, because other gaps wait on them**
Sandbox vs "work on a copy" (G80, unlocks G44, G53, G42); Google sign-in vs rclone (G58); sharing scope for Pages (G55, G90); how users choose an engine (G46); who else maintains this (G112); whether there is a paid tier (G115); the ten owed spec decisions.

**E. Consider deciding against, or deferring on purpose, with reasons**
G67 vendor cloud (conflicts with "own your data"; the Mesh home machine G68 is the consistent version); G16 chat share links (same conflict); G93 admin controls and G94 age gate until you target schools or families; G17 split view, G32 live camera and G02 32-bit Android (low impact for the target audience); G42 computer use until a sandbox exists; G47 other companies' agents; G09 script entry.

**F. Housekeeping**
Fix card stages, name the Mesh branch on card 64, tag the 117 untagged cards, move the private review findings into cards, and, with your OK, close the ~15 backup branches.

Caveats: some verdicts are untested on real phones, Windows or Mac (G07, G105, G109); G23 and G105 were verified from code only; impact and size are judgement.
