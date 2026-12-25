---
paths:
  - "**/desktop/src/renderer/**/*.tsx"
  - "**/docs/active/design/**/*.json"
last_verified: 2026-12-25
---

# Words people see

**Remove every line nobody needs. Write each line that stays as a complete, ordinary sentence.** Destin approved these on 2026-12-25; "wrong → his correction".

1. **Ordinary name, never a made-up one.** "Your other devices" → "Paired devices".
2. **No line that repeats the screen** or that nobody needs.
3. **Complete sentences, not fragments.** "Reduced effects keep it responsive." → "You can enable reduced visual effects to keep things responsive."
4. **Say what it means for the person.** State the next step only when it is not obvious: "Sign in successful." → "Sign in successful. Send another message to continue."
5. **A warning earns its place.** In order: can we prevent it, can it fix itself, can the person do something? If none, leave it out, unless it is about safety, privacy or losing work. Never guess a cause (`docs/error-message-standards.md`).
6. **Do not explain how the app works inside.**
7. **Labels and headings are statements, never riddles.** A yes-or-no popup may ask a question. So may a switch: he likes "Enable skip permissions mode?", so never add or drop a "?" there without showing him. "what it does, when it runs" → "Schedule".
8. **A button says exactly what pressing it does.** "Turn on sync and copy" → "Enable sync and download".
9. **One thing, one name.** Check the list below, then search the app, before choosing a word.
10. **His words go in unchanged.** Fix only typing slips and capitals, and tell him. If they do not fit or are not quite true, he rewrites them.
11. **Only the first word of a label gets a capital**, names aside.
12. **One short line if people need it to decide;** anything extra goes behind an (i).

| Say | Not |
|---|---|
| Enable sync | Turn on sync |
| Specialist | Helper, sub-agent |
| Try again | Retry |
| Sign in | Sign in again |
| Sign-in expires, has expired | ends, has ended |
| Open in browser | Open it again |
| Browse files | Open a file… |
| Files, Session files | Artifacts |
| Default model | Start on |
| Manage models and providers | Manage models |
| Connected services | Connected accounts |
| wants additional permissions | wants one more thing |
| No sound detected — device may be muted | No sound from your microphone |
| GPU acceleration | graphics chip |
| Not synced; synced (a project) | Only on this computer; shared |
| MB, GB | MiB |
| Advanced settings | Rules |
| Continue on this device | Talk here |
| Paired devices | Your other devices |
| Direct local connection | Online |

"Chat", "conversation" and "session" are all in use: match the screen you are on, do not convert one to another. Add a row when he corrects a word. Existing app text that breaks this is changed only when he has seen it.

**Guard:** labels written as questions: the screen check in `scripts/shoot/README.md`. The rest: `scripts/ui-review/wording-editor.md`, a fresh helper that reads each design before he does.
