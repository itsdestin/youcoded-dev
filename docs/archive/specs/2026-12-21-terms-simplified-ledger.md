---
status: shipped
created: 2026-12-21
---
# Ledger: Terms simplified

Word counts are whole-section (heading plus body, `wc -w`). "Old" is `youcoded/TERMS.md` as it stands (2,371 words). Because the iPhone additions add about 480 words, the fair baseline is old + proposed additions, about 2,850 words, against 2,641 new (about 7% shorter). Against the unchanged old file the new one is longer only because of the iPhone additions.

Numbering changed: draft "1A" and "7A" became real sections, so old 2-17 became new 3-19 (old 7 -> 8, 8 -> 10, 9 -> 11, 10 -> 12, 11 -> 13, 12 -> 14, 13 -> 15, 14 -> 16, 15 -> 17, 16 -> 18, 17 -> 19). Cross-references updated: Section 6 now points to Section 5 (was 4); the Termination survival list was renumbered.

## Per section

| New section | Old | New | Notes |
|---|---|---|---|
| Intro | 111 | 107 | iPhone added to the app list |
| 1 Software | 180 | 242 | Includes proposed iPhone open-source text (about +90) |
| 2 iPhone test version | 0 | 63 | Proposed text, verbatim |
| 3 Eligibility | 98 | 93 | |
| 4 Services we host | 145 | 181 | Includes proposed first-run bullet (about +60) |
| 5 Acceptable use | 244 | 218 | |
| 6 User content | 284 | 236 | |
| 7 DMCA | 232 | 224 | |
| 8 Third party | 184 | 267 | Includes proposed own-accounts paragraph (about +100) |
| 9 Apple | 0 | 157 | Proposed text, split into 3 paragraphs, wording unchanged |
| 10 Warranty | 105 | 105 | Capital block untouched |
| 11 Liability | 185 | 174 | Capital blocks kept |
| 12 Indemnity | 91 | 84 | |
| 13 Termination | 78 | 77 | |
| 14 Changes | 70 | 64 | |
| 15 No agency | 38 | 38 | |
| 16 Governing law | 39 | 39 | |
| 17 Disputes | 116 | 107 | |
| 18 General | 130 | 122 | |
| 19 Contact | 24 | 24 | |

## Substantive removals and merges

Intro
- "Continuing to use them means you accept" -> "By using them, you accept". Same acceptance.
- "offered free of charge" -> "free". Same.

Section 1
- Bullet 2 reordered so "keeps its own license / MIT does not relicense" is stated first; Android and iPhone details are sub-bullets. Draft's duplicate source-link sentences merged into one (About screen and github.com/itsdestin/youcoded both kept). Draft said "Consult the matching release's component inventory, preserved notices and corresponding-source materials"; now "are available" (see unsure item 2).
- "Each repository carries its own LICENSE file" -> "has". Same.

Section 3 (old 2)
- Merged "not directed at children under 13" with "must be at least 13". Same rule.

Section 4 (old 3)
- Dropped "a few small backend services" lead-in wording and "Opt-out" restated as "You can opt out". Same.
- "provided on a best-effort basis" -> "best-effort". Same.

Section 5 (old 4)
- Item 1-9 shortened only; each prohibition kept. "Probe, scan, or stress-test" kept. "Misrepresent your identity" examples kept in shorter form.
- Last paragraph: "if the Services are being abused ... at our discretion" kept.

Section 6 (old 5)
- Warranty item 2 "or fall foul of Section 4" -> "break Section 5". Same.
- "for the purpose of operating and distributing" -> "to operate and distribute". Same.
- "within a reasonable time", "cannot be retroactively unlicensed" kept.

Section 7 (old 6)
- Removed "Note that"/"please"; "send a notice" for "please send". Same. "Notices sent to the email address above" -> "that email address".

Section 8 (old 7)
- Merged the two trademarks/third-party-terms sentences: "availability, behavior, data handling, retention, and terms are governed by them" and "your use of those services is governed by the corresponding third party's terms and privacy policy" now one sentence. Both statements kept.
- "References to third-party trademarks ... appear only to identify" -> "Third-party trademarks ... appear only to identify". Same.

Section 9 (new, from draft 7A)
- Not shortened beyond splitting into paragraphs. Legal wording kept as proposed.

Section 11 (old 9)
- "— or inability to use —" -> commas. "WHETHER" etc. kept. "FOR ANY AND ALL CLAIMS" -> "FOR ALL CLAIMS". Same.
- "To the extent any limitation in this Section is unenforceable" -> "If any limitation...".

Section 12 (old 10)
- "We reserve the right to assume" -> "We may assume". Same right.

Section 13 (old 11)
- "if continued provision creates risk" -> "if continuing to provide it creates risk". Same. Old said "Sections 5 ... 16 (general)"; renumbered.

Section 14 (old 12)
- Same content; "constitutes acceptance" -> "you accept".

Section 17 (old 15)
- Dropped "We hope it never comes to this, but:". Pure throat-clearing, no legal content.
- "shall be resolved" -> "will be resolved".

Section 18 (old 16)
- "These Terms, together with the Privacy Policy ... constitute" -> "are". Same.

## Things deliberately NOT changed
All capitalised blocks (warranty, both liability paragraphs), the $100 cap and twelve-month figure, DMCA registration number and agent address, Maricopa County and Arizona, jury/class waiver, consumer carve-out, CISG exclusion, all file/URL references.

## Generator compatibility
`gen-legal-pages.mjs` requires the body to start with `# Title` then `**Effective date:** ...` as the next paragraph, and builds the side contents list from `##` headings. Both kept. The frontmatter in the draft file must be removed when pasting into TERMS.md. Not run (TERMS.md untouched). Effective date left at September 3, 2026; must be bumped when shipped.

## Unsure / flag for lawyer
1. Section 1 "are available": old/draft said "Consult the matching release's ... materials". Reworded because "consult" read as an instruction. The GPL source offer is the point lawyers care about; the draft's [LAWYER] questions (a)-(c) remain open.
2. Section 6 licence and Section 12 indemnity were shortened lightly only; "sublicense", "irrevocable", "defend" all kept.
3. Section 13 survival list: Apple (9) and Third party (8) are not in it, same as old. Did not add (would be a new obligation).
4. Section 9 Apple text is draft wording verbatim; Apple's real required minimum terms may differ.
5. The brief's "shorter without losing meaning" has a limit here: most text is required legal boilerplate or capitalised, so savings are about 7%, not larger. Deeper cuts would risk meaning.

## Legal review merged (2026-12-21)

Source: `2026-12-21-iphone-terms-legal-review.md`. Final body 3,138 words (was 2,641 before this pass; every addition is a review item).

Applied:
- **Section 1 (open source, GPL).** Replaced the About-screen/GitHub-link wording with the review's source offer: complete source as built, with build scripts and settings, as the source bundle attached to each iPhone release on GitHub (linked from About); free; kept at least three years after we last distribute that version; mail-a-copy fallback at cost of sending; downloaded programs are Alpine's, with Alpine source URLs. Corrected fact: the Linux kernel and the small Alpine image (BusyBox, musl) ship inside the app. The Android inventory sentence was kept as its own sub-bullet.
- **Section 2 (test version).** Added "do not rely on it for important work" and the TestFlight feedback/screenshot/crash-report licence (free permission to use to fix and improve YouCoded) plus the screenshot privacy warning.
- **Section 3 (age).** Added the App Store listing age floor for iPhone and the note that connected AI services have their own minimum ages (many 18). Parent-permission sentence kept.
- **Section 4 (first-run downloads).** Corrected: the app contains the Linux system; only Claude Code (claude.ai) and standard programs such as Git, Node, Python (Alpine servers) are downloaded.
- **Section 8 (AI accounts).** Replaced with the review's wording: Claude Code signs in through its own screens, charges can add up quickly, follow each provider's minimum age and rules on using accounts in other apps.
- **Section 9 (Apple).** Rewritten as our own license agreement covering all ten Apple minimum points: contract between you and us and we are solely responsible; non-transferable license on Apple-branded products; support (Apple has none); warranty/refund and "no other warranty"; product and other claims with no liability cap beyond law; IP claims; legal compliance/embargo/export; third-party terms; Apple as third-party beneficiary. Removed "where it conflicts, Apple's applies" and the mixed-up document names; added the open-source carve-out (open-source license wins for that part). Said Apple's Media Services Terms are between you and Apple.
- **Section 17 (disputes).** Added "and nothing in these Terms overrides your local consumer law" (review 2b).
- **Section 19 (contact).** Added [COMPANY STREET ADDRESS] and [COMPANY PHONE] placeholders (Apple point 8). Destin must supply real values; a public phone number is his decision.
- **PRIVACY.md note.** Written as `2026-12-21-privacy-testflight-note.md`.

Not applied, and why:
- **Ship full GPL/LGPL/MPL license texts inside the app, keep the bundle online, and publish the source release.** Engineering steps, not Terms wording. I did not promise in the Terms that the texts are in the app, since that would be a promise the app may not yet keep. Items to do before shipping.
- **Anthropic email, OpenAI re-check, lawyer hour (Apple vs GPL-2.0, export classification, Apple's downloaded-code risk), Apple age questionnaire, encryption answers.** Business and legal steps outside the text. Terms wording says only what the review recommended.
- **Review 6.5 (brand), 6.4 (privacy link), 6.6 (acceptance clause), 6.7.** Review says no Terms change.
- **Review 1's "Section 3" cross-reference** is now "Section 4" after renumbering (applied, not skipped).
- **Alpine URLs** (gitlab.alpinelinux.org/alpine/aports) used as written; the review says to confirm them before publishing.
