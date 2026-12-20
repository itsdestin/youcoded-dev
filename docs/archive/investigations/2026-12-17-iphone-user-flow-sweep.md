---
status: shipped
card: 89
---

# iPhone sweep: what might turn users off (2026-12-17)

Seven separate checkers ran in parallel:
- A real iOS 26.2 simulator on GitHub (iPhone 16 Pro Max and iPhone SE).
- The real phone backend driving the real page.
- Safari's engine on Linux, made to act like the iPhone page.
- Code reviews focused on logic, Safari quirks, a newcomer's eyes, and chat and content.

How to read the labels:
- **SEEN** means a checker watched it happen.
- **CODE** means the code clearly does it, but nobody watched it.
- **SUSPECTED** means it is likely but not proven.

Each checker's full notes, with screenshots, are in
`/tmp/claude-1000/s/258887392283/scratchpad/ios-sweep/<name>/findings.md`. That folder is temporary.

## Could not be checked

- **No real phone was used.** The test iPhone was not connected.
- **The simulator taps were fake.** They could not do real swipes, drags, the keyboard, landscape or iOS 27, because only iOS 26.2 was available.
- **Two things you reported did not reproduce anywhere:** menus that open and then vanish, and full blank pages. That is **not** proof they are fixed. They most likely need a real finger swipe, a real phone's speed, or the app returning from the background.
- **The fastest way to catch them:** reconnect the test phone, or screen-record it the next time it happens.

## Must fix: users will hit these and feel the app is broken

1. **The desktop "No active session" screen appears on iPhone. SEEN.** This matches the new-session problem you reported. It appears:
   - when you close your only chat;
   - while the past-chats list loads slowly, which can take up to 30 seconds;
   - for a moment on every launch;
   - by code, when a chat fails to start, the error lands on that desktop screen.

   Cause: the phone's own first-chat screen only draws when it is sure there are no past chats. Every other case falls through to the desktop screen.

2. **Several buttons do nothing on iPhone. CODE; the simulator saw nothing open.**
   - Help links: Community, Known issues, Roadmap.
   - Donate.
   - The marketplace "Open" and repo links.
   - The changelog link.

   They use a way of opening links that the iPhone app quietly ignores. Small fix.

3. **The app silently stops talking to its own assistant engine. SEEN.**
   - If the engine is unreachable for about 16 seconds, for example after the phone sleeps, the page gives up for good.
   - No "reconnecting" banner appears, and Send still looks like it works.
   - Wake-up recovery is switched off for the iPhone.

   This could explain a lot of "it just stopped working" reports.

4. **Dead ends and white screens. CODE.**
   - If iOS clears the app's page from memory in the background, the app can stay white.
   - The "Paused too long" screen has no Try again button.
   - A crash in any screen other than chat, terminal, games or browser takes down the whole app with ":( YouCoded failed to start" and a raw error.

5. **Every iPhone shows the Android announcement. SEEN.**

6. **Setup done offline says "You have not set up any model providers" even after a key was entered. SEEN.** Create session stays greyed out with no reason given.

7. **The slide-up pages drawer covers the New session form. SEEN in the simulator, on the Pro Max, in all four layouts.** The Create session button ends up under the tab bar.
   - Separately, in the Minimalist layout on Marketplace, the drawer sometimes fails to rise at all. That was seen in the Linux Safari engine only, not confirmed on a phone.
   - Both fit your "drawer breaks" report.

8. **Editing a note or markdown file: the keyboard covers Save and Cancel. CODE.**

9. **There is no way to delete a chat. SEEN.**

## Apple review and trust risks

10. **Donate / Buy Me a Coffee shows on iPhone.** Apple often rejects outside donation links. Hiding it on iPhone is one line.

11. **The privacy and About text is wrong for iPhone.**
    - It does not mention ChatGPT, OpenRouter or how pasted API keys are stored.
    - It describes Claude running on the phone, which is not true on iOS 26.
    - Usage stats are on by default.
    - Bug reports go to public GitHub with no warning that they are public.

12. **The iOS 27 Claude Code box downloads code to run.** Apple rule 2.5.2 may object. This was noted earlier and is unchanged.

## Annoyances: they make the app feel unfinished

- **Tap targets are too small** (Apple's minimum is 44 points).
  - Attach and Browse skills are 20×20 and sit 6 points apart.
  - Send is 28×28.
  - The drawer handle is 20 points tall.
  - The "‹ All options" link is 20 tall.
  - The close X buttons are 28×28.
- **The code-block Copy button is invisible on touch.** It only shows on mouse hover.
- **Desktop wording on the phone:**
  - "Ctrl+C / Ctrl+A" in the long-press menu.
  - "Click to…" labels.
  - "CLI".
  - A bare "EDIT" chip that, tapped once, jumps to the scary "Full auto" warning.
- **Defaults that do not match:**
  - The first-run picker starts on Coder; the drawer starts on Assistant.
  - One form says "No folder"; the other says "Select folder…".
  - The default AI model differed between the two simulators.
- **Wrong or confusing errors:**
  - "Anthropic didn't accept your API key" appears when no key was ever added.
  - An old key error shows on the ChatGPT card.
  - "Paste a new key" opens the top of Settings instead of the key box.
- **OpenRouter and "API key" are never explained,** and there is no "where do I get a key" link.
- **After reopening the app:**
  - The chat is listed under "Previous sessions".
  - The error banner and some details are gone.
  - Some replies can be lost.
- **Closing an empty chat opens a heavy "Close session" sheet** with tags, pin and mark complete.
- **No visible close button** on the model picker, Filters or Browse skills. Tapping outside works, but nothing says so.
- **Connect to Desktop jumps straight to a Tailscale notice** with no explanation.
- **The app ignores iPhone's Larger Text setting.**
- **Landscape gets desktop styling. CODE.**
- **The "Free on this phone (Coming soon)" card looks unfinished.**
- **On iOS 26, the first-run check reports Claude Code as "installed".** Needs a code look.
- **On iOS 27, Claude Code is pre-selected before it is set up.**
- **Polish:**
  - The Marketplace filter chips run off the screen.
  - "Marketplac/e" breaks onto two lines on the SE in the Kuromi theme.
  - Projects sits differently in Minimalist.
  - The "Add provider" hint text is cut off.

## Checked and fine

- Fresh install reaches the first screen.
- Setup accepts and rejects keys with clear notices.
- All four tabs, every Settings page and Marketplace open and close.
- Every dialog has an X.
- No sideways wiggle anywhere.
- The SE screen fits.
- Sending and switching chats works.
- Dialogs rise above the keyboard.
- Switching layouts works.
- Relaunching, and leaving to Safari and coming back, both recover.
- Copy and paste are available to the page.
- Popups close when you tap the background.
- Long text wraps.

## Added 2026-12-18: one more fresh checker (code reading only, nothing watched)

Full notes: `/tmp/claude-1000/s/258887392283/scratchpad/ios-sweep/fresh/findings.md`.

Likely major:
- **Library photos may arrive as HEIC.** The photo picker passes the original file, which is often HEIC (`RootViewController.swift:549`). The assistant only reads png, jpg, gif and webp, so a camera photo could arrive as a plain file the assistant can't see. Screenshots are fine. Check with one real photo.
- **No way to put the keyboard away.** The shell removes iPhone's keyboard "Done" bar (`AppWebView.swift:88`). Its comment says the page has its own way to close the keyboard, but none was found.
- **"Contribute to YouCoded" and "Let your assistant try to fix it" offer a 1 GB download** that needs programs an iPhone can't run. It fails with "The download didn't finish", which wrongly blames the network, and Try again can never work.
- **"Download my data" in Account does nothing.** The phone's save dialog always answers "cancelled", and the page shows nothing.

Minor:
- **The Return key sends the message, and there is no way to type a new line on a phone.** This may be intended.
- **Claude Code-only switches show on iOS 26** in Permissions: skip-permissions and "Messages from your other sessions".
- **Two buttons do nothing:** "Custom sound" and the Specialists "Open folder".
- **Installs can show a raw timeout.** Skill and theme installs give up after 30 seconds with a raw "Request skills:install timed out" message while the install keeps going.
