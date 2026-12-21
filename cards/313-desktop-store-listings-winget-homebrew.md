---
id: 313
title: Desktop store listings: winget, Homebrew and small stores first, working toward the big stores
stage: explore
tags: desktop, release, growth
branch: 313-desktop-store-listings-winget-homebrew
created: 2026-12-05
why: G04 "i want to work toward both small stores/listing and bigger ones. we may have already made some listing" — first check which listings exist.
---
Progress
Done: winget: listed as YouCoded.YouCoded (1.3.2 approved 2026-12-13, 7 weeks after submitting); 1.3.5 update submitted 2026-12-14 (microsoft/winget-pkgs#505873, validation passed, moderator-approved). SourceForge mirror cleaned to 5 folders; it copies every GitHub release automatically (incl. betas). AUR still blocked; Homebrew/Scoop/Chocolatey/Flathub not listed.
Next: Automate winget: WinGet Releaser GitHub Action in desktop-release.yml (official releases only), needs a classic token with public_repo saved as a repo secret by Destin. Each winget submission runs a validation install on a fresh US Windows machine that counts as a new user — add its minutes to the cleanup list (wecoded-marketplace worker/src/lib/admin-filter.ts RUNNER_WINDOWS) in the same step.
Blocked: Destin to create the token.

Chats
