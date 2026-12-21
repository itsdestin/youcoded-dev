---
status: shipped
created: 2026-12-19
owner: Destin approves every word before anything goes live
---

# Draft: Terms of Service wording for the iPhone app

**Nothing here is published.** It is proposed wording only. Nothing changes until Destin approves the words and a lawyer has looked at the points marked **[LAWYER]**.

## Where the Terms live

There is one source and one generated copy. Edit only the source; the web page is rebuilt from it.

| Copy | Path | Note |
|---|---|---|
| Source (the authority) | `youcoded/TERMS.md` | Effective date September 3, 2026 |
| Web page (generated) | `youcoded/docs/terms.html` | Built from `TERMS.md` by `youcoded/docs/tools/gen-legal-pages.mjs`; served at youcoded.ai/terms.html. Never hand-edit. |
| In-app link | `youcoded/desktop/src/renderer/components/AboutPopup.tsx` (`TERMS_OF_SERVICE_URL`) | Opens youcoded.ai/terms.html. No text of its own. |
| Other links | `youcoded/README.md`, footer of `youcoded/docs/index.html` | Links only |

Related, not part of the Terms: the Privacy Policy `youcoded/PRIVACY.md` (+ `docs/privacy.html`). It already covers the iPhone app, so no change is proposed there.

The website work is on the separate branch `session/website-ios-testflight`, worktree `/home/destin/youcoded-dev/worktrees/sessions/website-ios-testflight`. It has not touched `TERMS.md` (identical to this branch). Not edited. The new wording should land after that branch merges, or be applied by whoever merges second, so the generated `terms.html` is rebuilt once.

## Proposed changes

### 1. Who the Terms cover (intro)

**Current:**
> These Terms apply to your use of the YouCoded desktop and Android applications, the marketplace and theme registries ...

**Proposed:**
> These Terms apply to your use of the YouCoded desktop, Android and iPhone applications, the marketplace and theme registries ...

**Why:** The iPhone app is not named anywhere, so it is not clearly covered.

### 2. Test version of the iPhone app (new Section 1A, after Section 1)

**Current:** Nothing.

**Proposed:**
> **The iPhone app is a test version.** For now, the iPhone app is shared through Apple's TestFlight, a testing program run by Apple. It may have bugs, change, lose your data on the phone, or stop working with little or no notice. Apple's TestFlight terms also apply to you, and TestFlight builds expire. We may end the test at any time.

**Why:** Strangers can already join through the public link; they should know it is unfinished. Section 8 already disclaims warranties, so this adds no new promise or liability.

**Note:** When the app reaches the App Store, delete this section (or reword it) with the next Terms update.

### 3. Open-source parts inside the iPhone app (Section 1, third bullet)

**Current:**
> Bundled third-party programs, libraries, data and other components retain their own licenses. Android includes Alpine runtime components (including GPL/LGPL-licensed programs and libraries), modified musl and npm dependencies. Consult the matching release's component inventory, preserved notices and corresponding-source materials; YouCoded's MIT license does not relicense them.

**Proposed:**
> Bundled third-party programs, libraries, data and other components retain their own licenses. Android includes Alpine runtime components (including GPL/LGPL-licensed programs and libraries), modified musl and npm dependencies. The iPhone app includes open-source parts too, among them Node.js, React, a small Linux system (the Linux kernel through unkernel, and Alpine Linux with BusyBox, musl and other programs) and Pyodide. Consult the matching release's component inventory, preserved notices and corresponding-source materials; YouCoded's MIT license does not relicense them. The iPhone app's **About** screen lists each part, its license and where its source lives. The source code for these parts is listed, with links, on the app's About screen and at github.com/itsdestin/youcoded.

**Why:** Linux and much of Alpine are GPL, which requires saying so and saying where to get the source. The list mirrors `IOS_LIBS` in `AboutPopup.tsx` (checked 2026-12-19).

**[LAWYER] GPL source offer:**
- (a) Is "write to us and we will point you to it or provide it" enough, or must the offer be a written offer valid for a set time (commonly three years) or a source link that sits next to the download?
- (b) Because the iPhone app downloads the Linux system and Alpine packages at first run (from Alpine's servers) rather than shipping all of it in the app, who owes the source: us, Alpine, or both?
- (c) Does Apple's App Store or TestFlight distribution conflict with GPL-2.0 (the old "Apple terms vs GPL" problem)? Please check the Linux/BusyBox parts specifically.

### 4. Apple's terms (new Section 7A, after Section 7)

**Current:** Nothing.

**Proposed:**
> **iPhone app and Apple.** If you get the iPhone app from Apple's App Store or TestFlight, these Terms are between you and us, not Apple. Apple's standard license agreement for apps (the Apple Media Services Terms / Licensed Application End User License Agreement) also applies, and where it conflicts with these Terms about your use of the iPhone app, Apple's applies. Apple is not responsible for the iPhone app or anything in it, including maintenance, support, warranty, or claims about the app (for example, that it does not work as promised, or that it breaks someone's rights). If the app fails to meet a warranty that cannot be waived by law, you may tell Apple, and Apple may refund the price (the app is free, so there is nothing to refund). Apple and its subsidiaries are third-party beneficiaries of these Terms for the iPhone app and may enforce them against you once you accept them.

**Why:** Apple requires these points in an app's terms (or accepts its standard agreement). They put no new duty on you or us beyond Apple's own rules.

**[LAWYER]:**
- (a) Confirm the exact wording Apple requires, and whether we use Apple's standard EULA unchanged or our own custom one with these minimum terms.
- (b) Confirm the "Apple prevails on conflict" and "third-party beneficiary" lines are right for TestFlight as well as the App Store.
- (c) Check how this fits with the existing Arizona law and court choice (Sections 14 and 15).

### 5. AI services and your own accounts (Section 7, new paragraph)

**Current (Section 7):**
> When you choose a cloud model or connected service, you authorize YouCoded to send the content needed for that request to that service. ...

**Proposed (added right after):**
> On the iPhone app, you connect your own accounts. Depending on your iOS version, that is a ChatGPT sign-in, an OpenRouter key, an Anthropic API key, or Claude Code running inside the app. Those accounts, keys and any charges belong to you and are between you and that provider. You are responsible for following their terms and for keeping your keys safe. Your sign-ins and keys stay on your phone (see [PRIVACY.md](./PRIVACY.md)). We do not provide, resell or pay for any AI service, and a provider can change or end its service without us.

**Why:** Parity with the existing Section 4 item 6 and Section 7, spelled out for what iPhone users actually do. Says nothing new about how the app works beyond what the Privacy Policy already says.

**[LAWYER]:** Anthropic's and OpenAI's terms may limit using personal sign-ins (as opposed to API keys) inside a third-party app. Please review what we may tell users to do.

### 6. Downloads on first run (Section 3, new bullet)

**Current:** Section 3 lists the Worker, game backend, analytics and static registries.

**Proposed bullet:**
> **First-run downloads on iPhone.** On newer versions of iOS, the app downloads a small Linux system and Claude Code the first time it needs them, from Alpine Linux's public servers and claude.ai. We do not host these. They need an internet connection and some storage, and may change or become unavailable.

**Why:** A user should know the app fetches things from others after install. Matches `PRIVACY.md` (Setup downloads).

### 7. Items checked and left alone

- Eligibility (13+): Apple's age rating is set in App Store Connect, not here. Please keep the two consistent (**[LAWYER]** to confirm whether Apple's 13+/17+ rating options change anything).
- Termination, indemnification, liability cap, governing law, disputes, general: unchanged. They already say "the Services", which now includes the iPhone app by change 1.
- Section 12 (Modifications): needs a new **Effective date** at the top when this ships.
- Marketplace/theme submissions (Sections 5-6): not available differently on iPhone; no change.

## Open points for Destin (not legal)

- **Brand guide is out of date:** `docs/brand/README.md` Section 10 says "Never claim: an iPhone app". The app now exists and strangers can install it. This draft states only facts (a test version, through TestFlight) and makes no marketing claim, but the guide line should be updated by Destin's approval.
- **Tone:** wording matches the existing Terms (plain, "we", short sentences). Section 4's Apple paragraph is longer because Apple's required points are specific.
- **No new promises:** nothing here promises features, support, uptime or an App Store date.

## After approval (not done)

1. Apply the approved wording to `youcoded/TERMS.md` and bump the effective date.
2. Run `node docs/tools/gen-legal-pages.mjs` from `youcoded/` to rebuild `docs/terms.html` (and `--check`).
3. Coordinate with `session/website-ios-testflight` so both land cleanly.
