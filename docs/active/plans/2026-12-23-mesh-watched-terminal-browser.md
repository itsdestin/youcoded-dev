---
status: draft
---

# The terminal and the assistant's browser on a watched chat (plan only, nothing built)

A "watched chat" is one another of your devices runs. Today both views say "This lives on Laptop."

Sizes are rough and come from reading the code; nothing here was tried.

## 1. The live terminal

**What you would see**
- Computer: open Terminal on a watched chat and see Laptop's terminal moving, as if you sat there. Scroll and copy work.
- Phone: the same picture. A computer's terminal is much wider than a phone, so it is either shrunk to fit (small text) or full size with sideways scrolling. This is a drawn choice for you.
- You type in the usual box and press Send. It arrives as a chat message and shows up in Laptop's terminal.
- Not possible from here: arrow keys, menus drawn inside the terminal, single key presses. The key buttons above the box are hidden. Stop and permission cards work as they do now.
- Laptop offline: the last picture, greyed, with the existing offline bar.

**Why read-only.** design.md (line 1671) forbids another device sending raw keys: they can loosen permissions or run commands unseen. Your note "typing in a terminal counts like typing in the chat" (q15 C-8) is met by sending the text as a message, the path that already exists. It gives a watching device no power it does not already have in the chat view.

**What must be built**
- Laptop already keeps each terminal's recent output and size, and already streams both to a browser visiting over Remote access. Reuse that.
- A new one-way message in the watching protocol: recent output when you open the view, then new output in batches, plus size changes. Sent only while the view is open. A raised protocol version, so an older app shows today's sentence.
- The terminal view gains a "look only" mode. It must send nothing at all, including the automatic replies a terminal makes by itself, and never resize Laptop's.
- The box in terminal view sends a chat message instead of refusing.

**Risks**
- Security: whatever is on the terminal (including a secret printed there) reaches your other device. It is sealed end to end and not stored by the server. No new way to control Laptop.
- Speed: the terminal redraws constantly while the assistant works. Through our server a device may send about 300 messages per 10 seconds, shared with chats and files. Batching about twice a second (about 20 per 10 seconds) leaves room; expect a half-second lag. On the same Wi-Fi it goes directly and can be faster.
- Looks: a narrow window cannot reflow Laptop's lines.

**Size:** medium. About 500 to 700 lines with tests.

**Recommendation: build it for the first release.** It is the most visible break of "a chat looks the same everywhere", most of the plumbing exists, and read-only adds little risk. The cheaper alternative (only send typed text, show nothing) is poor: you would type without seeing.

## 2. The assistant's browser

**A fault to fix first, whatever else is decided.** When the assistant stops to ask something about a website ("allow this site?", "send this form?"), a watching device appears to receive the card, but its answer goes to the watching device's own browser, which has no such question. Laptop keeps waiting. Read from the code (`main/ipc/browser.ts` BROWSER_ANSWER; no watched-chat routing), not tried. Fix: forward the answer to Laptop like any other approval. Small, about 100 lines. It cannot cover "please do this yourself in the browser"; that stays on Laptop.

**What you would see (the view)**
- Computer and phone: the Browser panel shows Laptop's page, updating about once a second. Address and tab names shown. You watch; clicks and typing do nothing, and the panel says so (words to be approved).
- A phone has no browser panel today, so where it opens there is a drawn choice for you.

**What must be built**
- Laptop already produces a live stream of pictures for its own panel. Send a smaller, slower copy to the watcher, only while the panel is open, dropping pictures it cannot keep up with.
- A look-only version of the panel.
- Phone: a place to open it.

**Clicking and typing from another device (not proposed for now).** Large. It hands another device direct control of websites where the assistant may be signed in, needs rules for two people clicking at once, and feels sluggish over our server.

**Risks**
- Security: the pictures can show signed-in pages (mail, bank). Sealed end to end, your devices only, not stored. A stolen, still-paired phone could watch.
- Speed: a full-rate stream (about 10 pictures a second, around 1 MB/s; estimate) would crowd out chats and files through our server. One smaller picture a second is roughly 50 to 100 KB/s (estimate) and about 10 messages per 10 seconds. It also uses phone data.

**Size:** view-only medium, about 500 to 800 lines with tests, plus the phone screen. With clicking and typing: large, several times that.

**Recommendation:** in the first release, fix the unanswered question card and keep today's sentence in the panel. Add the look-only view in the next release. The card fix removes the case where work silently stalls; the view is mostly reassurance and costs the most data.

## Order

1. Browser question card (small, a fault).
2. Read-only terminal plus send-as-message.
3. Look-only browser.

Before building 2 or 3, the screens need drawn options (phone terminal width, where the phone opens the browser, the look-only words).
