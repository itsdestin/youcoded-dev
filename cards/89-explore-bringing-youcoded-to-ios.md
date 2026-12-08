---
id: 89
title: Explore a YouCoded app for iPhone
stage: explore
priority: P2
tags: other-features, misc, feature
branch: 89-explore-bringing-youcoded-to-ios
created: 2026-10-15
summary: iPhones can only use YouCoded through Safari pointed at another device; compare ways to offer a real iPhone app.
area: Devices & sync
side: both
vision: everywhere.added.ios
work: session/89-iphone-app
---
Progress
Done: 2026-12-07 on a real iPhone (TestFlight builds 7-12): app recovers by itself after a pause; log visible in Files; network commands (netscan/ping/nslookup/ifconfig/nc); node; zip/unzip; python via Pyodide in the page; saved paths follow a moved data folder; press-and-hold menus; only content selectable; Package tier row removed on both phones; master merged in
Next: Build 13 upload; confirm Python inside the simulator; Destin's phone feedback; Office on iPhone is a possible later step
Blocked: Signing: the Apple credentials only work from master today, and the app does not exist in App Store Connect yet. Both are Destin's to do or approve.

Chats
- 2026-11-26 session/89-iphone-app: chat started

From the old roadmap (other-features › misc, status decision, seen on n/a, last checked 2026-09-23)
Explore bringing YouCoded to iOS. Today an iPhone only reaches the app through Safari pointed at another device. Options: a native app around the shared interface (minus on-device runtime, which App Store rules refuse), a pair-to-desktop-only app, or a web client over an encrypted remote connection. Wanted: a written comparison of cost, App Store limits and what each can do before any build. Constraint: an iPhone app cannot start other programs and rule 2.5.2 bars downloaded code, so no bash, git or Claude Code on the phone; likely shape is the built-in assistant with in-app file tools plus "connect to my computer". Destin 2026-10-05 triage (roadmap-triage-2026-10-05#4): postponed until after 1.3.1
