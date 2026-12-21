---
id: 372
title: iPhone: after-merge follow-ups (signing box, website popup, Terms, brand guide)
stage: planning
tags: ios, release
related: 89
branch: 372-iphone-after-merge-follow-ups
created: 2026-12-20
why: Destin 2026-12-19, at the iPhone merge: separate signing environment for session/* test builds (needs a new Apple API key from Destin; GitHub secrets cannot be copied); website TestFlight popup after the next iPhone build; review the Terms draft (docs/active/specs/2026-12-19-iphone-terms-draft.md, four lawyer flags); brand guide still says 'Never claim an iPhone app'. Deferred: error notes lost on relaunch (medium, transcript format); Return key newline on phones (his call). Apple review and polish later ('only fix what users experience as broken atp').
work: session/372-iphone-follow-ups
paused: Everything for the TestFlight beta is done; the rest waits for an App Store launch decision
---
Progress
Done: Landed: youcoded#866 (error notes, ios-test-builds key split, GPL/MPL source bundle + About link, Terms/Privacy for iPhone), #867 (website TestFlight popup, Destin's wording), youcoded-dev#439/#440. Phone (480) 442-0530 recorded in ~/system/legal/README.md.
Next: App Store launch only: street address (home vs virtual mailbox) before uploading a custom EULA; ~1h lawyer (Apple vs GPL-2, export classification, downloaded code); re-check OpenAI sign-in terms before any paid feature. First real ios-source release: confirm it publishes on the next TestFlight run.
Blocked: nothing.

Chats
- 2026-12-21 session/372-iphone-follow-ups: chat started
