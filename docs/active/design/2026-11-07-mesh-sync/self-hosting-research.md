---
status: active
---
# Self-hosting / the always-on device: everything Destin has said, and where it stands

Written 2026-12-13 to steer one deck (`mesh-sync.self-hosting.json`). Internal names: "super-host", "keeper"; his words vary ("superhost", "always-on device", "self-hosted keeper"). Source keys as in `DECISIONS.md`: `qN` = deck `mesh-sync.questions-N`, `d-chats` = design-chats, `review-devices`, `chat <date>` = his own message in a session. All quotes are his, as written. His own words win; later beats earlier.

## (a) Decided (his quote, source)

1. **The goal is owning your data, and the dream is no middleman.** "i think the dream would be for this to be able to function entirely without a central server or host service, as users might want to fork the app or build their own, and full self-hosting is more in the spirit of opensource, but i want to understand costs/benefits/tradeoffs etc better." [q2 Q-1, 2026-11-08] Vision: "Your own private cloud. You host your own data. Real privacy, not a policy promise." [VISION.md]
2. **Offer both an own device and our server.** "i think we should build to offer either a or c. i think many youcoded users will either already be somewhat technical, or will quickly be encourage by youcoded itself to become more technical. as such, they may have or buy things like a rasperry pi or have an always-on mac mini or something that could host, in which case they should be allowed to pursue that option. if users cont have a device or just prefer, they can use youcoded relay?" [q4 Q-2, 2026-11-10]
3. **Our server first, own device next.** Picked "Our relay first", noting "i want to understand potential costs and such first though. we're currently on free cloudflare i think". [q5 Q-1, 2026-11-10] (The server is built.)
4. **What it is: a whole YouCoded, not a special tool.** "yeahhh i think i'd want the self-hosted "keeper" or whatever to basically just be its own fully self-contained youcoded instance/super-host or something like that." [chat 2026-11-10] He then answered Yes to: "A super-host: a complete YouCoded with no window, doing everything our relay does and more, on hardware you control." It pairs like any device, keeps every chat and project in full with no limit, hosts chats and runs replies itself, catches your other devices up, passes live words between them, and opens in a browser. It can read your chats because it is yours. [q7 S-1, 2026-11-11]
5. **Where it lives: at home only.** Picked "A device at home" (a desktop left on, a Mac mini, a Raspberry Pi). A rented server was offered and not picked. [q7 Q-5]
6. **Three paths, none required.** Same wifi directly, your own always-on device, our server. Holds. His note: "does "straight over the same wifi" mean we're basically getting tailscale-backed live syncing for free as an alternative option?" [q14 U-7, 2026-11-14]
7. **Our server stands in only while the always-on device is down.** Picked "Yes: the relay holds waiting data only while the super-host cannot be reached", with a switch to turn it off. [q12 Q-13, 2026-11-13] With an always-on device, our server stores nothing for that user otherwise. His stated purpose: "i think the premise of the super-host offering is that it should allow self hosting and also reduce load/strain on our servers/relay when possible." [q7 Q-6 note, 2026-11-11]
8. **Our server is on by default, with a line and a switch.** [q13 Q-3] One-device users cost nothing and see nothing. [q15 R-2 note; DECISIONS §13]
9. **No self-run copy of our server.** Picked "No. Self-hosting means running a super-host". [q8 Q-4, 2026-11-12]
10. **Away from home: "generally fine" through our server, but compare the own-door options first.** "i think this is generally fine? though, when we get to it, i will want to better understand the different methods like tailscale vs tunnels" [chat 2026-11-11]. Same day: "is that safe though? i'm pretty sure there were reasons we moved remote access away from wifi to a tailscale-only function..." (the same-wifi path was later reviewed and built).
11. **The release waits for it.** Picked "The first release waits until the super-host is ready" over the recommended "follows in the next release" (181 seconds on that deck). [q14 Q-3, 2026-11-14] Written down as "Release waits for the super-host (self-hosted always-on device)". [DECISIONS §8]
12. **Remote access is replaced inside the apps; the open-in-a-browser view stays** (still through Tailscale) and is how an always-on device is looked at. [q8 Q-3]
13. **Backup: any one device backs up for all.** A super-host does it at all hours. [q11 Q-3] A chat is "complete" on computers and an always-on device ("keep everything"); phones keep recent chats. [q9 Q-1]
14. **A chat's device never changes by itself;** a new chat can start on any device that is on. "A super-host is always available." [q14 U-3; q12 S-3 Yes]
15. **Quitting counts as safe when our server or the always-on device has the lines.** [q9 Q-3 "keeper-counts"]. Later he picked "as designed" over "count our server as waiting, not safe" on the same idea. [q15 C-14]
16. **Test devices:** "we can do this z13 on cachyos, my desktop on linux, and my phone in theory". [q14 Q-7] He owns a Raspberry Pi 5 (runs Home Assistant, Tailscale, wake-on-LAN for his desktop) and an old 2014 Intel Mac mini. [chats 2026-10-01, 2026-12-05]
17. **Money:** free for everyone at fixed limits; reopen "after i begin actually encountering issues". [q7 Q-8]
18. **The Devices list already marks "Always on"** as a word on the device's line; the wording was approved. [review-devices R-2, R-13]
19. **Security wording:** "End-to-end encrypted" may be used, short, with caveats. [q13 Q-6] Whitehat plus standards checks required. [q14 U-17]
20. **Rules that apply here:** plain words, no jargon; one-device users see nothing extra; "Don't ask again"; layout is decided on drawn pictures; build only from existing parts. [DECISIONS §10, §11, §13]

## (b) Conflicts, superseded, and things that shifted

- **"Release waits" was decided when "super-host" meant a screenless box.** The manager now recommends the in-app switch first and the box later. That keeps the wait but changes what he is waiting for, and the Pi and Mac mini he named (q4, q7) become "later". He has not approved this: on 2026-12-13 09:21 he wrote "signed in. confused about 1. can you give me more context on always on devices", then asked for this review. So it is a proposal, not a decision.
- **"No permanent keep-awake"** (computers stay awake for a reply, 2 hours at most; closing a lid still sleeps it) [q13 Q-7; q4 Q-5] clashes with an always-on computer, which must not sleep. It was written for ordinary use; the switch needs its own rule.
- **"The dream is no central server"** [q2 Q-1] versus what is built: away from home, an always-on device is reached through our server (as a pipe that stores nothing). It removes storage and cost, not traffic. His own wording of the purpose ("reduce load/strain") matches that, but "fully equal to using ours" in the question text (q7 Q-6) over-promised.
- **q7 Q-6 and Q-7** he answered with confusion ("i'm a bit confused as to where this begins to overlap or replace our existing remote access system?", "i'm extremely confused"). Q-7 was resolved by dropping the self-run server (q8 Q-4). Q-6 stands as "generally fine" with the comparison still owed.
- **"relay", "host", "mesh" are words he dislikes** [DECISIONS §10], yet he kept the status words "Direct local connection" and "Connected via YouCoded mesh relay" on 2026-12-13. The deck avoids them anyway.
- **d-chats C-7 (2026-12-07)** he asked for room "to inlcude some additional detail on what it is, how it works, benefits/risks, alternatives (superhost + tailscale), etc" in the settings explanation for the two device switches. An explainer page for the always-on choice is therefore already wanted.
- **q12 Q-13 vs q15 C-14**: our server holding lines "counts as waiting" was recommended; he picked "as designed" (counts as safe). Fine, but it means with the server on, "safe to quit" can be true while only our server holds the lines.

## (c) Open: nobody has answered

1. Which form is first: switch in the app, screenless box, or both (asked 2026-12-13 in chat; he asked for context instead of answering).
2. Does the release still wait if the first form is only the switch?
3. What the switch does about sleep (plugged in vs battery, lid closed).
4. One or several always-on devices (built to allow several; never asked).
5. How strongly we say that messages away from home still pass through our server, and that the always-on device can read everything.
6. How the always-on computer updates (an updated app restarts; nobody is there to press it). The design says a super-host updates itself by default [design 5.10, B-4]; he never saw this.
7. Turning it off versus removing it.
8. Away-from-home methods (Tailscale, a tunnel, opening the router). Comparison owed [chat 2026-11-11]; his Pi already runs Tailscale.
9. Screens: where the switch lives, the first-time window, pairing a box with no screen, its row in Devices, what other devices show when it is down. None drawn yet.
10. Box only: where its secret key lives on a screenless machine (design O28: system keyring, a chip, or a password at start; refuses plain files), signing in to Claude on a box with no screen, installing on a Pi (arm chip, nobody has tried it).
11. Whether the phone offers anything (an iPhone or Android phone is never "always on").

## (d) Built and missing (read from the integration build, `64-mesh-scratch/integrate`, 2026-12-13)

Built, **test-only** (four switches keep it off in a shipped app):
- A windowless start for **Linux only** (`superhost-main`): refuses to start if the Mesh is off or the secret store is not a real one.
- A start-at-login file for Linux (`superhost-unit`) that is written but never switched on by itself.
- Pairing with no screen: type the code a screen device shows into a terminal; the matching number is approved on the screen device (`superhost-pair`, `superhost-control`, `superhost-cli`).
- The "always-on" marker in the device list, and the Devices row word "Always on".
- The route from other devices to it through our server without our server keeping anything (`keeper-path`), signed receipts, and the rule that our server holds data only while it is unreachable and the user has not switched that off (`holding-policy`), with grace times so a blink changes nothing.
- A Devices status flag, "waiting for the always-on device", in the engine.
- Tests, including independent security review (found problems, fixed or listed).

Missing:
- Any screen or switch: nothing in Settings turns it on, and no first-time window.
- Windows and Mac (the existing app is not a background program: closing the window quits it; a small tray icon exists only for the buddy feature); start at login for Windows and Mac.
- Keep-awake while plugged in.
- Where the box's key lives (open decision), Claude sign-in on a box, packaging, the Pi's chip type, self-update, how a box is looked at in a browser away from home.
- Real-machine proof: runs 14-17 moved chats between two real computers over our server and same-wifi; the always-on role itself has not been run on real hardware by a normal user path.

## (e) The manager's current recommendation (unconfirmed by Destin)

- **v1 = a "keep this computer on for my devices" switch in the normal app.** It keeps running in the background, starts when the computer starts, pairs through the normal screens, uses the normal key storage, needs no terminal. It covers his desktop at once.
- **A screenless box (Raspberry Pi, Mac mini) comes later.** Most of it is built; it needs a key decision, packaging, updates and a setup flow.
- **The honest limit:** away from home, messages still pass through our server. It does not keep them, and it cannot read them, but the traffic goes through it. The always-on computer removes storage and cost, not the pipe. Own-door methods (Tailscale, tunnel, router) are the only way around, and they are later and technical.
- The deck steers this by asking only what he has not decided, and re-asks one thing that conflicts with a later answer: whether the release still waits (Q-2).

## What he has not said (do not assume)

- He has never said the switch version is enough, nor that a box must ship in release one.
- He has never asked for several always-on devices, a rented server, a phone as always-on, or a self-run copy of our server (he dropped it).
