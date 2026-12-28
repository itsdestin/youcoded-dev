---
status: draft
---
# Wording guide: text people see in YouCoded

*Draft for Destin's review; not in effect. Each example is what an agent wrote → his correction. Quoted text is exact; the rest is described. Dates are 2026, his local time; the code is the deck step.*

**In short: remove lines nobody needs. Write each line that stays as a complete, ordinary sentence.** Of the 10 lines he retyped himself, 9 got longer and none got shorter.

## Rules

**1. Use the ordinary name for a thing, never a made-up one.**
- "Talk here; files stay there" → "Continue on this device" (10 Dec, mesh A-1)
- "Your other devices" → "Paired devices" (7 Dec, mesh R-2)

**2. Remove any line that repeats the screen or that nobody needs.**
- "Phone paired new devices. This phone is now paired with:" → "This phone is now paired with:" (22 Dec, mesh Q-23)
- "Both sides already hold chats and projects. Combining puts them together. Nothing is deleted." → no line at all (23 Dec, mesh Q-63)

**3. Write what stays as a complete, ordinary sentence, not a clipped one.**
- "YouCoded is drawing without your graphics chip, so it may feel slow. Reduced effects keep it responsive." → "GPU acceleration is unavailable, so your app may feel slow. You can enable reduced visual effects to keep things responsive. Change this any time in settings." (13 Dec, lighter effects W-11)

**4. Say what it means for the person and, if they must act, what to do next.**
- "Sign in successful." → "Sign in successful. Send another message to continue." (18 Nov, sign-in R2-3)

**5. A warning must earn its place.** Ask in order: can we prevent it, can it fix itself, can the person do something? If not, do not show it, unless it is about safety, privacy or losing work (approved 23 Dec, agent workflow L-fix).
- *Fix itself:* a "get a new code" button when a pairing code runs out → the code resets by itself (7 Dec, mesh R-3)
- *Let them act:* "This chat didn't start." → the app retries by itself, then shows an error with Report bug (22 Dec, mesh Q-28)
- When an error does show, never guess its cause: `docs/error-message-standards.md`.

**6. Do not explain how the app works inside.**
- Grey lines about how automations work, spread across the screen → one (i) beside the title (7 Nov, pages A-runs)
- Sizes in "MiB" → MB or GB (1 Nov, Android R-2)

**7. Labels and headings are statements, never riddles. Only a yes-or-no popup may ask a question.**
- "what it does, when it runs, what it may do" → "Schedule", "Permissions" (7 Nov, pages A-job; the left side is how he described the labels, the right side is the agent's fix)

**8. A button says exactly what pressing it does.**
- "Turn on sync and copy" → "Enable sync and download" (11 Dec, mesh T-2)
- "Open it again" → "Open in browser" (7 Oct, tickets ST2-6)

**9. Call one thing by one name everywhere.** Check the word list, then search the app, before choosing a word.
- "This project's files are not shared" → his reply: "when have we ever used the term "shared" for projects? do you mean synced?" (23 Dec, mesh L-15)

**10. When Destin gives the words, use them unchanged.** Fix only plain typing slips and capital letters, and tell him. If his words are too long or not quite true, say so and let him rewrite them.
- He gave a description for cloud caching; the agent built its own shorter version → "this is not the copy i gave you. if we need to shorten it, i want to do it." (22 Dec, mesh Q-25)

## Word list

*In app:* in the released code today. *Mesh:* his correction on a branch, not released yet. *Correction:* he said it, but it is not in the app.

| Say this | Not this | Source |
|---|---|---|
| Try again | Retry, Try again now | In app; 12 Oct, SF-1 |
| Sign in (button) | Sign in again | In app; 18 Nov, R-6 |
| Sign-in expires / has expired | ends / has ended | In app; 17–18 Nov, Q-where, R-11 |
| Open in browser | Open it again | In app; 7 Oct, ST2-6 |
| Browse files | Open a file… | In app; 14 Nov, office R-1 |
| Default model | Start on | In app; 5 Sep, P-3 |
| Manage models and providers | Manage models | In app; 20 Oct, R-7 |
| Connected services | Connected accounts | In app; 19 Sep, C-11 |
| wants additional permissions | wants one more thing | In app; 19 Sep, C-3 |
| No sound detected — device may be muted | No sound from your microphone | In app; 3 Nov, N-1 |
| GPU acceleration | graphics chip | In app; 13 Dec, W-11 |
| Files, Session files | Artifacts | In app; workspace rules, brand guide |
| Not synced | Only on this computer | In app; design guide, sync words |
| MB, GB | MiB | In app; 1 Nov, R-2 |
| Advanced settings | Rules | Correction; 8 Nov, pages C-rules |
| Continue on this device | Talk here, Continue here | Mesh; 10–11 Dec, A-1, T-1 |
| Enable sync for this project | Sync this project here first | Mesh; 11 Dec, T-1 |
| Paired devices | Your other devices | Mesh; 7 Dec, R-2 |
| Direct local connection | Online | Mesh; 13 Dec, S-4 |
| synced (a project) | shared | Mesh; 23 Dec, L-15 |

## To decide

1. **"Enable sync" or "Turn on sync"?** The app says "Turn on sync"; he changed it to "Enable" twice on 11 Dec.
2. **Questions as titles.** Rule 7 says never, yet he wrote "Pair this device?" and "Enable cloud caching?" (22 Dec). Are yes/no popups an exception? Are switches?
3. **Capitals.** He approved sentence case everywhere, but types "Global Context" and "(Not Available)". Does his exact capitalisation win? The app now has both "Browse files" and "Resume on Next Launch?".
4. **Chat, conversation or session?** The app uses all three, and so does he.
5. **Helper, specialist or sub-agent?** The app says the first two; mesh drawings also say "sub-agents".
6. **How technical may a name be?** He chose "GPU acceleration" over "graphics chip", but the design guide says to describe what happens, not how it works.
7. **When to state the next step.** He added one after signing in (18 Nov), but cut "Press Send again once you're reconnected" as self-explanatory (13 Nov, R3-8).
8. **Problems nobody can act on.** On 24 Nov he wanted a short floating notice for them (K-4); on 23 Dec he approved not showing them.
9. **(i) or a plain line?** He has chosen each at different times (design guide, open question Q4).
10. **Word limits.** He approved a limit per kind of text on 18 Nov (design guidance Q-6), but no numbers were set.
