---
id: 336
title: Android: ship a small fixed set of extra programs (jq, sqlite, a text editor)
stage: explore
tags: android, android-only, feature
related: 1, 89
branch: 336-android-ship-a-small-fixed
finish: On Android the assistant can run jq and sqlite3, and a person in the terminal can open a file in nano; each program was built for the phone, tried on a real one, and the app's size growth is known.
created: 2026-12-07
why: The old Android app let people pick a 'package tier' that installed extra command-line programs. The rebuilt app cannot install anything after the fact (Android only runs programs shipped inside the app), so those programs are simply gone and the tier row was removed on 2026-12-07. The assistant misses jq and sqlite (commands fail and it works around them); people who type in the Android terminal miss an editor most. Destin agreed to one fixed, modest set shipped in the app instead of tiers: jq, sqlite, nano, maybe vim. Not planned: make/cmake, tmux, fzf, unless someone asks.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
