---
status: draft
date: 2026-12-11
updated: 2026-12-13
card: 89
---

# iPhone app: notes for Apple's reviewer, and the precedent list

Draft. Destin asked (deck answer Q-3, 2026-12-11) that the case "heavily rely on examples of similar apps that do
exist in the store". Research was done on 2026-12-11; anything marked UNVERIFIED was not confirmed from a source
and must be checked again before it is sent to Apple.

## 1. The text to paste into "Notes for review" (draft, re-checked against the code 2026-12-13)

Three gaps found on 2026-12-13 were settled the same day (section 7).

> YouCoded is an open-source AI assistant (MIT licence, source at github.com/itsdestin/youcoded). The same app
> ships for Mac, Windows, Linux and Android.
>
> **Signing in.** The app works with the user's own AI account: a Claude or ChatGPT plan they already pay for,
> OpenRouter credit, or their own API key. We do not sell, resell or charge for any of them, and the app takes no
> payment of any kind. To try it, choose **Use an API key** on the first screen and paste the Anthropic key
> below; it is ours, limited to a small amount of credit, and works on any iPhone. It powers the app's own chat.
> "Claude Code" sessions need a Claude subscription of the user's own and are not covered by this key; everything
> else in the app can be reviewed with it.
> Key: [pasted here in App Store Connect only. Kept on Destin's computer at
> ~/.config/youcoded-dev/app-review-anthropic.key (a throwaway key he made for the reviewer, 2026-12-13); never put
> it in a repo]
>
> **The Linux environment.** To run Claude Code, the app contains a small Linux system that runs entirely inside
> WebKit's WebAssembly engine, in the app's own sandbox, with no JIT entitlement and no private API. Its kernel and
> base system are in the binary. Only when the user taps "Log in with Claude" does it fetch Claude Code (Anthropic's
> own release) and standard Alpine Linux packages (Git, Python and similar) into that sandbox, the way iSH Shell, a-Shell, Pyto and Code App
> install packages today. None of it can reach outside the app's container or call native iOS interfaces, and it
> does not change the app's features or purpose: the assistant uses it the way a person uses a terminal, to run
> commands on the user's own files, each shown and (by default) approved by the user first.
>
> **Remote computers.** Pairing with the user's own computer is optional and needs that computer to run
> YouCoded; the app is fully usable without it.
>
> **Community content.** Themes and skills come from a public, moderated catalogue. Every item and every review has
> a Report button, and anyone can hide everything from a maker on their device. [Reports reach the team only once
> the marketplace server change is merged.]
>
> **Licences.** Settings > About > Licenses > Open-source libraries lists every bundled component, including the
> Linux kernel inside unkernel (GPL-2.0) and Alpine Linux, with where their source is published.

## 2. Precedents (apps on the App Store that run user code or a Linux system on the phone)

| App | What it runs on the phone | History with App Review |
|---|---|---|
| iSH Shell (apps.apple.com/us/app/ish-shell/id1436902243) | Alpine Linux by x86 emulation; gcc, Python, Node | Oct 2020: two-week removal notice under 2.5.2 ("not self-contained, remote package updating"). Appeal accepted, app stayed. ish.app/app-store-removal |
| a-Shell (id1473805438), a-Shell mini (id1543537943) | Local Unix terminal; compiles C to WebAssembly and runs it; pip | Nov 2020 termination notice, appeal granted 2020-11-17 |
| Pyto (id1436650069) | Python, a WebAssembly runtime, a shell with git, PyPI installs | none found (UNVERIFIED) |
| Code App (id1512938504) | Node, Python, C, C++, PHP, Java, a package manager | none found (UNVERIFIED) |
| UTM SE (id1564628856) | Whole PC emulator, no JIT | Rejected June 2024, approved July 2024 |
| Pythonista 3, Juno, Carnets, Codea, Scriptable, JSBox | Local Python / Jupyter / Lua / JavaScript | none found |
| Swift Playground (Apple) | Compiles and runs user code (iPad) | Apple's own |

Not comparable, do not cite: Blink Shell, Termius, Working Copy, Textastic (remote or editing only).
No App Store app was found using our exact engine family (Linux compiled to WebAssembly in a web view).

## 3. The rules in play (fetched from developer.apple.com/app-store/review/guidelines on 2026-12-11)

- **2.5.2**: apps "may not ... download, install, or execute code which introduces or changes features or
  functionality of the app". An exception exists for educational apps whose code is fully viewable and editable.
- **4.7** (mini apps, chatbots, plug-ins, emulators): software not in the binary must have content filtering
  and a report mechanism (4.7.1), must not be handed native interfaces (4.7.2), must not be given data or
  permissions without consent each time (4.7.3), needs an index with links (4.7.4) and age handling (4.7.5).

## 4. Arguments that have worked before

1. The code is the user's, not ours: the app itself never changes.
2. Consistency: Apple's reading would remove many established apps, including its own.
3. Self-contained: engine, kernel and shell are in the binary; only user-requested packages are fetched, into the sandbox.
4. The app's primary purpose does not change (the wording Apple itself used in 2026).
5. Concede narrow points quickly; escalate by appeal and phone call if refused.

## 5. The live risk: Apple's 2026 action against "vibe coding" apps

In March 2026 Apple blocked updates to Replit and Vibecode under 2.5.2. Press reports say Replit was told to open
generated apps in an external browser instead of inside the app; it shipped again on 2026-05-15. Apple has not
published what changed.

**This touches YouCoded Pages directly**: a Page is a small app the assistant builds and the app then shows
inside itself. That is the pattern Apple objected to, more than the Linux environment is. Not yet decided:
whether Pages on iPhone ship as they are, open in Safari, or are limited to pages from the moderated catalogue.
Decided 2026-12-13: the first submission leaves Pages out; bringing them back is card #90.

## 6. Fallbacks we can offer a reviewer without a new design

Agreed with Destin (Q-3): argue first, then fall back to remote-only (Claude Code runs on the user's computer,
the phone is the remote control). A smaller step to offer first: switch off package installs inside the Linux
environment, as iSH did temporarily in 2020.

## 7. Found on 2026-12-13, to settle before sending

1. **Reviewer sign-in. DECIDED 2026-12-13 (Destin): an Anthropic API key from his free Anthropic Console credits**
   (changed from an OpenRouter key the same day), through the bare API key route only: his credits do not work with
   Claude Code, and the app never hands a pasted key to Claude Code (checked: first-run.ts saves it to the native
   providers only; nothing in main/ reads ANTHROPIC_API_KEY). Give it a spend limit; check the credits have not expired before
   each submission, since a review can come weeks later. Saved 2026-12-13 at
   ~/.config/youcoded-dev/app-review-anthropic.key; Anthropic accepted it that day (model list, no cost). Apple
   Intelligence as a free provider was considered and set aside for now (apps get only the small on-phone model).
   Was: no model works without an account and setup cannot be skipped, so Apple's reviewer needs
   one. Options: a capped OpenRouter key paid by the company (cheapest, works on every iPhone), a demo Claude
   account (shows the main feature, costs a subscription), or both.
2. **The first-start download. DECIDED 2026-12-13 (Destin): download when the person taps "Log in with Claude".**
   Built: claude-box.ts gates every quick question until the box has finished one start. Was: Claude Code (about 110-200 MB) and Alpine packages are fetched at first launch,
   before any choice, and again on later launches until the person signs in somewhere (first-run.ts `detectAll`,
   prerequisite-installer.ts `detectAuth`). Owner chose "Start it early" for speed. Review risk: 2.5.2 reads most
   strictly on code fetched without the user asking; a cellular user also pays for the download unasked.
3. **Pages. DECIDED 2026-12-13 (Destin): hidden in the first App Store version, with the clear intention to bring
   them back** (card #90). Built: capability `pages: false` on the iPhone only.
