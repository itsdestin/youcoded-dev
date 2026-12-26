---
status: active
---
# What should sync across devices, and what does

**Headline:** chat and project data, Pages and Personal files sync. None of the app-wide preferences do, except the "cloud caching" switch. The Mesh was read as it stands in the worktree. **(P)** = only on polish. Paths are under `/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/youcoded/desktop/src/`; line numbers are from polish. This was a code read; nothing was run.

## A. Should sync, and does
| What | Where |
|---|---|
| Chat names, notes, pin/complete, tags on chats, effort, Fast, permission mode | `main/mesh-records-bridge.ts`, `main/mesh/control/settings.ts` |
| Tag names/colours, project names/descriptions | same |
| Pages with their data, loose files in Personal | `main/mesh/service.ts:3049`, `:3069` |

## B. Should sync, and does not
Fit: **key** = one more key; **merge** = combine per item; **ref** = names per-device things.

| What the person sees | Saved at | Fit | Size |
|---|---|---|---|
| Status bar chips shown | `renderer/components/status-bar/widget-catalog.ts:207` (localStorage) | key | tiny |
| Quick chips | `main/skill-config-store.ts:173` (`~/.claude/youcoded-skills.json`) | merge; some ref a skill | small |
| Read/unread dots (**already decided, no Mesh code found**) | `main/create-runtime.ts` (`unseen-replies.json`) | per-chat key | small |
| Pinned pages (deliberately excluded today; conflicts with his rule) | `main/pages/pages-store.ts:567`; exclusion `main/mesh/service.ts:3049` | merge | small |
| Starred skills, starred themes, own lists (P) | `main/skill-config-store.ts:97-155` | merge, ref | small |
| Own prompt shortcuts | `main/skill-config-store.ts:194` | merge | small |
| Starred models | `renderer/components/model/ModelPicker.tsx:163` | merge, ref provider | small |
| Timestamps, reply details, context display, deleted files shown | `renderer/state/theme-context.tsx:83-88` | key | tiny |
| Chat naming mode | `main/naming-settings.ts:9` | key; its model is ref | tiny |
| Own assistants (P) | `main/harness/preset-store.ts` (`~/.youcoded/assistants/`) | folder, like Pages | small |
| Own specialists | `main/harness/specialists/catalog.ts:214` | folder | small |
| Voice vocabulary | `main/voice/voice-vocabulary.ts:38` | merge | small |
| Hidden marketplace makers | `renderer/state/hidden-makers.ts:6` | merge | tiny |
| Game favourites, appear offline | `main/prefs-service.ts:118` | merge / key | tiny |
| "Don't show again" choices | e.g. `renderer/components/CloseSessionPrompt.tsx:37` | key | tiny |
| Show hidden files, file view | `renderer/components/project-view/hidden-files.ts:10`, `ProjectView.tsx:67` | key | tiny |
| Comments on files outside projects | `main/doc-comments/doc-comments-store.ts:22` | ref path | large; defer |

## C. Stay per device
| What | Reason |
|---|---|
| Panel widths, window/buddy position, terminal size | This screen |
| Reduced effects, power saving, local engine settings and models, voice downloads | This hardware |
| Sign-ins, API keys, page connections, paired devices | Secrets |
| Volume, mute, custom sound file | This room; a file path |
| Computer alerts (P) | A person may want only the phone to ring |
| Read-aloud device voice | Voices differ |
| Saved folders, Office recents | Paths; synced projects are already listed |
| Browser choice and allowed sites | Tied to that browser's sign-ins |
| Update/beta choice | Protects one machine from a bad beta |
| Queued messages, drafts | Could send twice; drafts are held back by decision |

## D. Unclear
| Item | What syncing does, including harm | My pick |
|---|---|---|
| Theme and look (`main/ipc/appearance.ts:56`) | Familiar everywhere. But dark on the desktop darkens the phone, and a custom theme needs its folder (`~/.claude/wecoded-themes`) sent first. | Sync, with one "Use a different look on this device" switch |
| Skills, plugins, connected tools | Same abilities everywhere. But it installs running code, may fail on a phone, and tools need sign-ins. | Keep as the separate card he picked. Later: show "on your other device, Install" |
| `~/.claude/CLAUDE.md` | The assistant knows you everywhere. But it may name one computer's paths, and two edits can conflict. | Sync as a file, keeping both copies on conflict |
| Memory (`~/.claude/projects/*/memory`) | Same, but folder names come from local paths and need mapping. | Sync for synced projects, after CLAUDE.md |
| Automations (P) (`main/automations/automation-store.ts`) | Visible everywhere. **Harm: each device could run the job, double-sending and double-spending.** The type has a per-device run switch, but I found no code in `main/automations` that reads it. | Sync the definition, running only where switched on. Build the switch first |
| Default model/runtime (`main/prefs-service.ts:14`, `main/ipc/model.ts:11`) | Same start everywhere. But it may name a local or signed-out model. | Sync; fall back locally without overwriting the choice |
| Keyboard shortcuts (`~/.claude/keybindings.json`) | Claude Code's file; I found no app shortcut editor. Mac and Windows keys differ. | Per device |
| Always-allow grants, default Skip permissions (`main/harness/permission-store.ts:9`) | Fewer prompts. But one tap grants commands on every computer. | Per device |
| Media maker, read-aloud speed (`main/media/prefs.ts:51`) | Convenient, but a maker may cost money or lack a key. | Sync speed only |

## E. Simplest mechanism
**One table, `SYNCED_PREFS`.** Each row holds a name, a validator, whether it is a single value or a per-item list, and how to read and write it. Each value travels in the existing log as `rec:pref:<name>` or `rec:pref:<name>:<item>`, newest wins. Per-item entries let two devices add different chips without losing either.

| Part | Rough lines |
|---|---|
| New scope and JSON value in `settings.ts` | 40 |
| Table and generic bridge, both directions plus first import | 130 |
| One main-process file and a `useSyncedPref` hook, replacing localStorage | 90 |
| Rows, about 5-8 lines each | 120 |
| Assistants, specialists: two more folders on the Pages carrier | 40 |
| **Total, before tests** | **about 420** |

**It replaces** the separate localStorage read/write code for these settings and the Pages `.pins` exclusion. Tags and projects can stay on their current bridge.

**Rules it needs:**
- Untouched defaults are never sent, or a new phone could overwrite real choices.
- Existing values have no saved time. On first pairing, combine lists; for single values, the first device's wins.
- An item missing on this device stays in the data but is hidden, never deleted.
- Sliders save on release. I found no log clean-up in `main/mesh/control`, so each change stays.
