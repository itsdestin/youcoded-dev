---
status: draft
created: 2026-12-21
reviews: docs/archive/specs/2026-12-19-iphone-terms-draft.md
---

# Legal review of the iPhone Terms draft (plain English)

**This is a research review, not legal advice.** No file was edited except this one. Items marked **needs a lawyer** are judgment calls where being wrong costs real money or a pulled app. Everything below was checked against the sources linked in each item (read 2026-12-21).

## Verdict table

| # | Item | Verdict |
|---|---|---|
| 1 | GPL source offer (About-screen links + GitHub repo) | **Not enough. Needs an engineering step + new wording** |
| 2a | Apple vs GPL-2.0 | **Needs a lawyer** (low-to-moderate risk; mitigations below) |
| 2b | Apple section vs Apple's required list | **Change wording** (5 of 10 required points missing) |
| 3 | Users' own AI accounts | **Change wording + one email to Anthropic** |
| 4 | Age | **Change wording** |
| 5 | TestFlight beta | **Change wording** (add feedback licence; update Privacy) |
| 6 | Other (draft error, export, contact info, governing law) | Mixed, see below |

---

## 1. GPL source offer

**What the draft does:** the About screen lists each part with a link to the project's home page (for Linux "github.com/pithings/unkernel", for Alpine "alpinelinux.org"), and the Terms say source is "listed, with links, on the About screen and at github.com/itsdestin/youcoded".

**Verdict: not enough.** Two plain reasons.

1. **We are the distributor of what is inside the app.** The GNU project's own answer: "if you distribute binaries, you must distribute the complete corresponding source code too. The exception for the case where you received a written offer ... is quite limited." ([GPL FAQ, UnchangedJustBinary](https://www.gnu.org/licenses/gpl-faq.html#UnchangedJustBinary)). GPL-2.0 section 3 gives only three ways out: ship the source with the program (3a), ship a **written offer valid at least three years** to give anyone the source for no more than the cost of copying it (3b), or pass on an offer you received (3c, only for non-commercial redistribution) ([GPL-2.0 text](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html)). A link to the upstream project's home page is none of these. Upstream might not host the exact version we shipped, and "corresponding source" also means the build scripts and settings (for Linux: the kernel config and any patches).
2. **Offering it "next to the download" is the GNU project's own reading.** The same place is fine as long as there are "clear instructions people can follow to obtain the source" and it stays available "as long as you distribute the object code" ([GPL FAQ, SourceAndBinaryOnDifferentSites](https://www.gnu.org/licenses/gpl-faq.html#SourceAndBinaryOnDifferentSites)). Apple's store cannot host the source for us, so the About screen is the "place".

**Answers to the draft's questions**
- (a) A vague "write to us and we will point you to it" is not enough. A written offer must be specific, valid for at least three years, and cost at most the copying cost. A link in the app to the exact source is the cleanest.
- (b) **Who owes source for the downloaded Alpine packages:** Alpine (and its mirrors) is the distributor of those packages when the user's phone fetches them. We do not hand them over, so we most likely owe nothing for them. That relies on us not mirroring, re-hosting or bundling them. Keep it that way, and say so in the Terms. We **do** owe source for the roughly 22 packages that are inside the image we ship (the Linux kernel, BusyBox, and the rest of the shipped image; list in `ios/runtime/pins.env` and `package-lock.json`). Note the draft's wording in change 6 is wrong about this (see item 6).
- Packages downloaded later that are GPL-3.0-or-later: downloading them keeps us out of GPL-3's extra rules (the "installation information" rule) as long as we stay out of shipping them. `docs/ios-runtime.md` already makes this call; I agree. **Needs a lawyer** only if that ever changes.

**The practical, low-effort compliant approach (engineering step)**
1. For every app version we ship (TestFlight builds included, because strangers already receive them), attach a **"source bundle"** to a GitHub release named for that version: the exact source tarballs of every GPL/LGPL/MPL part inside the app (Linux kernel as built, its `.config`, any patches, the unkernel build scripts, BusyBox, apk-tools and other shipped Alpine packages). Alpine's tarballs and recipes (the `APKBUILD` files) come from Alpine's own source locations, so this is mostly downloading and zipping at the pinned versions. Reuse the process Android already uses ("corresponding-source materials", per the existing Section 1).
2. Ship the **full GPL-2.0 text** (and LGPL/MPL texts) inside the app. A link is not the same as giving each recipient a copy (GPL-2.0 section 1). The `legal/` folder the app already carries for just-bash is the place.
3. Make the About screen link to **that version's release page**, not to project home pages. Add the three-year written offer there (wording below).
4. Keep the bundle online at least three years after we last distribute that version, and after any App Store release.

**Recommended wording (replaces the last two sentences of the draft's change 3)**

> The iPhone app's **About** screen lists each part, its license and where its source lives. For the parts licensed under the GNU GPL or LGPL, including the Linux kernel and BusyBox, we publish the complete source exactly as built, with the build scripts and settings, for every version of the app, at github.com/itsdestin/youcoded/releases (choose the release that matches your app version). It is free to download. We will keep it available for at least three years after we last distribute that version. If you cannot download it, write to support@youcoded.ai and we will send you a copy for no more than the cost of sending it. Programs the app downloads the first time you use it (see Section 3) are distributed by Alpine Linux, whose source is published at gitlab.alpinelinux.org/alpine/aports and in Alpine's source mirrors.

(Confirm the Alpine URLs before publishing.)

---

## 2a. Apple's terms vs GPL-2.0

**What the problem is.** In 2010-2011 the VLC developers and the FSF said Apple's App Store "Usage Rules" (limits on how many devices you may use, etc.) are extra restrictions that GPL-2.0 section 6 forbids. VLC was removed from the App Store ([coverage](https://www.computerworld.com/article/1347653/gplv2-blocks-vlc-from-apple-s-app-store.html), [FSF position as relayed on the VLC list](https://mailman.videolan.org/pipermail/vlc-devel/2010-November/077027.html)). It has never been settled in court.

**Why our situation is a little better**
- Apple's own standard license agreement now says its restrictions apply only as far as "the licensing terms governing use of any open-sourced components included with the Licensed Application" permit ([Apple standard EULA, paragraph a](https://www.apple.com/legal/internet-services/itunes/dev/stdeula/)). A custom EULA of ours can say the same, in our own words.
- GPL-2.0 has no "must be able to install your own modified copy" rule (that is GPL-3.0). The kernel and BusyBox are GPL-2.0 only. The risky GPL-3.0 packages stay out of the app.
- The GPL parts are separate programs running in a virtual machine inside the app. Our MIT code is not forced under GPL by that, but the kernel and BusyBox themselves still follow their own license.

**Why risk remains.** The people who could complain are the copyright holders of the Linux kernel and BusyBox. The Software Freedom Conservancy has sued over BusyBox before. The realistic outcome is a takedown request or demand letter, not a big damages case, and most of that risk disappears if item 1 is done well.

**Verdict: needs a lawyer** for a one-hour opinion, with these recommended defaults:
- Use our own custom EULA (item 2b) containing the open-source carve-out below.
- Do **not** say "Apple's terms prevail on conflict" as the draft does (that is the exact conflict). Use this instead:

> Nothing in these Terms or Apple's usage rules limits the rights the open-source licenses give you for the open-source parts of the iPhone app. Where they conflict, the open-source license wins for that part.

This applies the same way to TestFlight, which runs under the same Apple developer agreement.

---

## 2b. The draft's Apple section vs Apple's required list

Apple's [minimum terms for a custom EULA](https://www.apple.com/legal/internet-services/itunes/dev/minterms/) are ten points. Our Terms are acceptable as a custom EULA only if all ten appear. The draft's Section 7A covers some; the existing Terms cover a few more.

| Apple requirement | In draft / Terms? | Fix |
|---|---|---|
| 1 Acknowledgement: contract is only between us and the user; we, not Apple, are responsible for the app | Yes ("between you and us, not Apple") | Add "we, not Apple, are solely responsible for the app and its content" |
| 2 Scope of license: "a non-transferable license to use the Licensed Application on any Apple-branded Products" | **Missing** (Terms only point to MIT) | Add; keep the open-source carve-out so MIT/GPL rights are untouched |
| 3 Maintenance and support: we alone provide it; "Apple has no obligation whatsoever to furnish any maintenance and support" | Partly ("Apple is not responsible for ... support") | Use Apple's phrasing |
| 4 Warranty: refund by Apple; "no other warranty obligation whatsoever"; we handle the rest | Partly | Add the "no other warranty" half |
| 5 Product claims: we, not Apple, handle claims (product liability, legal, consumer protection, privacy). **Our liability to the user cannot be capped beyond what law allows** | Partly | Add. Section 9 already says "to the fullest extent permitted by law"; keep that wording |
| 6 IP claims: we alone investigate and defend them | Loosely | Add explicitly |
| 7 Legal compliance: user states they are not in an embargoed or "terrorist supporting" country and not on a U.S. restricted-party list | **Missing** | Add (also covers export, see item 6) |
| 8 Developer name, address, phone number and email for questions and complaints | Name and address only in Section 6; Section 17 has email, no address or phone | Add full legal name, address and a phone number to Section 17. A phone number is a new requirement for us. **Needs your decision** (a business line, not a personal one; the address in Section 6 is already public) |
| 9 User must follow third-party terms (their example: carrier data terms) | Partly (Section 4 item 6 and the draft's new AI paragraph) | Keep; add "including your AI provider's age and use rules" |
| 10 Apple and its subsidiaries are third-party beneficiaries and may enforce the Terms | Yes | Fine as drafted |

**Standard vs custom EULA.** If we upload no EULA, Apple's standard EULA governs by default: California law, Santa Clara County courts, and a $50 liability cap ([standard EULA](https://www.apple.com/legal/internet-services/itunes/dev/stdeula/)). That would sit awkwardly beside our Arizona terms and our $100 cap. **Recommendation: custom EULA** (paste Terms plus the Apple section into App Store Connect's license-agreement field, link to youcoded.ai/terms.html). Cost: we must keep all ten points correct. Benefit: one set of terms for all platforms.

**Draft lines to change**
- "Apple's standard license agreement ... also applies, and where it conflicts with these Terms ... Apple's applies" -> delete (see 2a and the Arizona/California clash). Replace with: "These Terms are our license agreement for the iPhone app. Apple's Media Services Terms also apply, but they are between you and Apple."
- The draft's pointer to "Apple Media Services Terms / Licensed Application End User License Agreement" is mixed up. They are two different documents.

**Governing law (Sections 14-15):** a custom EULA may choose Arizona law. No Apple rule bans it. Apple's list does not mention law. The one place it matters is a user in the EU/UK or similar: they keep their local consumer rights regardless (Section 15 already says so for courts; add "and consumer law" for completeness). **Needs a lawyer** only if you want to be sure of the jury-waiver and class-waiver wording for non-U.S. users.

---

## 3. Users' own AI accounts and keys

**Draft's new paragraph:** mostly fine. It correctly says accounts, keys and charges belong to the user. Changes recommended:

- **Charges.** Add that costs can add up and are the user's alone, because Claude Code can run many requests on its own. The providers already say this ([OpenRouter 3.2](https://openrouter.ai/terms): "responsible for all activity and charges ... whether or not authorized by you"; [Anthropic Commercial Terms H.1](https://www.anthropic.com/legal/commercial-terms): "Customer is responsible for fees incurred by its account"). Our current Section 9 cap and Section 8 disclaimer already cover us.
- **Anthropic API keys and Claude Code.** Anthropic's published rules ([Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)):
  - Third-party developers may **not** offer Claude.ai login in their own apps, route requests through Free/Pro/Max credentials, or "collect, store, or intermediate Claude.ai credentials or session tokens"; sign-in "must complete through Anthropic's own flow".
  - Anthropic does allow "an end user [to sign] in to the unmodified Claude Code binary with their own Claude subscription".
  - Running Claude Code "in your products or services ... requires agreeing to our Commercial Terms of Service", the binary must be unmodified, and we may not pay for or resell usage.

  What this means: the iPhone design (the real, unmodified Claude Code, run inside the box, user signs in through Claude Code's own flow, we never see the tokens) fits the allowed path. The sentence on Commercial Terms is the uncertainty: Claude Code is downloaded from claude.ai onto the user's own phone rather than preinstalled by us, so it is probably not "preinstalling" it. **Needs an email to Anthropic (sales contact link on that page)** to get written confirmation. That is a business step, not a lawyer step. Do not let the Terms promise more than the app does. Do not describe an "Anthropic sign-in" by YouCoded; say "Claude Code's own sign-in".
- **ChatGPT sign-in.** OpenAI's "Sign in with ChatGPT / plan usage" is open to "open-source projects, personal projects that run locally, and selected private apps", while "paid or remotely hosted" apps must ask first ([OpenAI cookbook](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt)). YouCoded is free and open source, so it fits today. **Re-check before the App Store release** and whenever the business model changes (a paid tier would flip it). Its Terms ([OpenAI Terms of Use, effective Jan 1 2026](https://openai.com/policies/terms-of-use/)) forbid sharing credentials and automated extraction; neither is what we do.
- **OpenRouter keys:** no problem; keys are the user's own and the Terms bar reselling, which we do not do.

**Recommended wording (replaces the draft's paragraph)**

> On the iPhone app, you connect your own accounts. Depending on your iOS version, that is a ChatGPT sign-in, an OpenRouter key, an Anthropic API key, or Claude Code running inside the app, which signs in through its own screens. Those accounts, keys and any charges belong to you and are between you and that provider. AI tools can send many requests, and charges can add up quickly, so check each provider's pricing and your limits. You are responsible for following each provider's terms, including its minimum age and rules on using your account in other apps, and for keeping your keys safe. Your sign-ins and keys stay on your phone (see [PRIVACY.md](./PRIVACY.md)). We do not provide, resell or pay for any AI service, and a provider can change or end its service without us.

---

## 4. Age

Facts: our Terms say 13+. Providers differ:
- Anthropic consumer terms: "You must be at least 18" ([Consumer Terms, Oct 8 2025](https://www.anthropic.com/legal/consumer-terms)). Anthropic's API Commercial Terms are business-only ("not for consumer use") ([Commercial Terms](https://www.anthropic.com/legal/commercial-terms)).
- OpenRouter: 18+ ([Terms s.2](https://openrouter.ai/terms)).
- OpenAI: 13+, with a parent's permission under 18 ([Terms of Use](https://openai.com/policies/terms-of-use/)).

So a 13-year-old can use the app shell but cannot legally hold any account the iPhone app needs, except ChatGPT. That is a *their account* issue, not ours, but the Terms should not imply otherwise.

**COPPA** (the U.S. children's privacy law) applies to services directed at under-13s or that knowingly collect their data. The amended rule fully applies from April 22, 2026 ([Federal Register](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule)). The Terms' current wording ("not directed at children under 13", "do not knowingly collect") is the standard general-audience position, and the iPhone app collects no analytics (per PRIVACY.md), which keeps exposure very low. **Fine, no change for COPPA.**

**Apple age rating.** Apple's ratings are 4+, 9+, 13+, 16+, 18+. "Unrestricted web access" raises a rating to 16+ ([Apple age ratings](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)). An app whose assistant can browse and run commands will probably answer that questionnaire in a way that gives 16+ or higher. A Terms floor of 13 beside a 16+ store rating looks inconsistent and, if the app is rated 16+, a 13-year-old cannot normally download it anyway. **Destin must answer the questionnaire honestly** (answers are not a legal choice to tune), then match the Terms.

**Recommended wording (replaces Section 2, first sentence)**

> YouCoded is not directed at children under 13, and you must be at least 13 years old to use the Services. On the iPhone app you must also be at least the age shown on the app's App Store listing. The AI services you connect have their own minimum ages (many require 18); you must meet them.

Parent-permission sentence stays.

**Verdict: change wording.**

---

## 5. TestFlight beta

- **Disclaimer:** the draft's Section 1A is good. Add: builds expire, **feedback is welcome and licensed**, and testers are asked not to rely on the app for important work.
- **Data Apple gives us:** TestFlight lets testers send screenshots with comments and crash reports, which reach us ([Apple TestFlight page](https://developer.apple.com/testflight/)). That is personal data (the tester's email if they use it, device info, anything visible in a screenshot) that PRIVACY.md does not currently mention (I found no TestFlight mention in it). **Add one sentence to PRIVACY.md** (not the Terms). The draft says "no change proposed" there; I disagree for this one point.
- **Feedback licence.** The Terms' only content licence (Section 5) is for marketplace and theme submissions. Feedback has no licence, which in theory leaves us unable to use a tester's suggestion or screenshot. The app is MIT, so the practical risk is small, but one sentence closes it.
- Apple's TestFlight terms themselves (who may test, age) are inside Apple's agreements with testers; I could not confirm a tester age limit from Apple's pages, so the Terms should not repeat one.

**Recommended wording (add to Section 1A)**

> If you send feedback, screenshots or crash reports through TestFlight, you give us permission to use them, without payment, to fix and improve YouCoded. Please do not include anything private in a screenshot. Please do not rely on a test version for important work.

**Verdict: change wording, plus one sentence in PRIVACY.md.**

---

## 6. Other items

1. **A factual error in the draft's change 6 (first-run downloads).** It says the app "downloads a small Linux system and Claude Code ... from Alpine Linux's public servers and claude.ai". Per `docs/ios-runtime.md` and PRIVACY.md, the Linux system (kernel plus about 22 packages) is **inside** the app; only Claude Code (from claude.ai) and the 38 tool packages (bash, git, curl, Node, npm, Python) are downloaded from Alpine. This matters for the GPL: what is inside the app we must give source for (item 1); what is downloaded is Alpine's. **Change wording:**
   > **First-run downloads on iPhone.** On newer versions of iOS, the app contains a small Linux system. The first time it needs them, it downloads Claude Code (from claude.ai) and standard programs such as Git, Node and Python (from Alpine Linux's public package servers). We do not host these. They need an internet connection and some storage, and may change or become unavailable.
2. **Apple's rule on downloaded code.** Apple App Review has historically been strict about apps that download and run code. Running downloaded Alpine and Claude Code inside the wasm box is novel. This is a review-risk, not a Terms matter, but if Apple rejects it, the Terms and first-run list change. Worth asking a lawyer familiar with Apple's developer agreement while the 2a opinion is bought.
3. **Export controls.** Apple's questionnaire asks about encryption. The app contains encryption libraries (OpenSSL via Node) and a Linux system with more. Answer it honestly in App Store Connect; U.S. rules for mass-market open-source encryption are usually light but need a one-time classification. **Needs a lawyer or an export-compliance check**, and the Terms need the "Legal compliance" line from item 2b. Suggested wording:
   > You confirm you are not in a country under a U.S. Government embargo or designated as a supporter of terrorism, and that you are not on any U.S. Government list of prohibited or restricted parties. You must follow U.S. export laws when using the app.
4. **Privacy policy linkage.** The App Store listing needs a Privacy Policy URL and the App Privacy answers ("nutrition label"). PRIVACY.md already says the iPhone app sends no analytics, which matches the Terms. Keep the in-app link and the listing link on youcoded.ai. No Terms change, but the TestFlight sentence in item 5 should land first.
5. **Brand/use of third-party names.** Anthropic allows saying in plain text that the product "runs Claude Code", but not "Anthropic or Claude Code" in our name or logo, or implying partnership ([Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)). Section 7's existing trademark sentence is consistent. Keep App Store text in plain words.
6. **Section 12 "continued use means acceptance".** Fine for software, but App Store users accept through Apple's flow. Keep it; add a new Effective date as the draft says.
7. **Section 3 and "any other third parties".** Nothing else risky found. The new Section 7A cross-reference to Sections 14-15 is fine as written.

---

## Top actions, in order

1. **Source release for every shipped iPhone version** (engineering): publish the exact source of the GPL parts and the build recipe, ship the license texts in the app, point About to it. Strangers can install TestFlight builds today, so this is not an "App Store later" item.
2. **Replace Section 7A** with a custom EULA that covers all ten Apple points, drops "Apple prevails", and adds the open-source carve-out. Needs your decision on a public phone number.
3. **Buy one hour of lawyer time** for: Apple vs GPL-2.0 (2a), export classification (6.3), Apple's downloaded-code risk (6.2).
4. **Email Anthropic** to confirm the Claude Code arrangement; re-check OpenAI's ChatGPT sign-in terms before any paid feature or the App Store release.
5. Fix the wording errors: item 6.1, age (4), AI-account paragraph (3), TestFlight feedback (5) plus one PRIVACY.md sentence.
