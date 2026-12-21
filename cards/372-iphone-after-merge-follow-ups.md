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
---
Progress
Done: Signing split done (ios-test-builds, Developer key, proven by a cable build). New TestFlight build out; outside testers sent to Apple's check. Brand guide line fixed. Error notes kept across reopen (PR #866). Terms simplified + legal review merged, approved by Destin; no street address for now.
Next: Phone number from Destin (Google Voice), record it in ~/system/legal/README.md; publish Terms + privacy line; GPL source bundle per iPhone build; website popup. BEFORE uploading a custom EULA to App Store Connect (App Store launch): Apple requires developer street address; decide home vs virtual mailbox then. Lawyer hour (Apple vs GPL, export) before App Store.
Blocked: nothing.

Chats
- 2026-12-21 session/372-iphone-follow-ups: chat started
