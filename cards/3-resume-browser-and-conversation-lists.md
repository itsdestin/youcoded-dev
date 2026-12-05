---
id: 3
title: Past conversations: browse, search and organize
stage: planning
priority: P2
tags: chat-data, resume-browser, feature
branch: 3-resume-browser-and-conversation-lists
roadmap: chat-data: Resume browser and conversation lists: eight clarity gaps.
created: 2026-10-15
summary: The past-conversations list is hard to find and cramped, its search misses some chats, and there are ideas for organizing it better.
area: Chat
side: screens
vision: chat.converse.resume, chat.converse.search, chat.converse.tags
---
Progress
Done: Resume browser filter chips restyled (youcoded#469, 2026-09-10). Tags on chip colours made readable (youcoded#506, 2026-09-17). Organize sheet no longer closes the whole browser on Escape (youcoded#562, 2026-09-24). Resumed conversations reopen on their own model, not a helper's (youcoded#678, 2026-10-22). Projects tab conversation cards now show tags.
Next: not decided. Open gaps still to check: no close button, no top-bar label, search cannot find words inside a chat, Priority not in the Tags filter, phone-width truncation.
Blocked: nothing recorded.

Chats

From the old roadmap (chat-data, status confirmed, seen on all, last checked 2026-09-10)
Resume browser and conversation lists: eight clarity gaps. (a) Nothing in the top bar says "past conversations" or "history"; the only door is the sessions chevron ("Sessions in this window") or /resume (beta tester). (b) No close button; only Escape or the dark area. (c) Cards older than a week show only a date, so same-day conversations look alike and the sort flip seems to do nothing. (d) A conversation whose model is not set up shows a greyed Resume Session and "Choose a model…" with no reason. (e) Nothing says how to open a row: the name opens Rename (a tester expected it to open the chat). (f) At phone width, row details truncate to stubs ("wecoded-m…"). (g) Priority shows as a tag but the Tags filter cannot narrow to it, and the note marker cannot be filtered. (h) The Projects page's list shows only Claude Code conversations, with no tags, note or model, and omits assistant ones.

Merged in #8 "Ideas: organizing past conversations"
Progress
Done: nothing recorded.
Next: not decided.
Blocked: nothing recorded.

Chats

From the old roadmap (chat-data, status parked, seen on all, last checked 2026-08-31)
Parked ideas: conversation lists (two things). (a) Enter in the Resume browser's search box opens the top result. (b) Conversation organizing: user-made folders, multi-select for bulk tag / hide / complete, and sort or filter beyond project · tag · show-complete (tag combinations, "untagged").

Merged in #5 "Search: three things it cannot find"
Progress
Done: nothing recorded.
Next: not decided.
Blocked: nothing recorded.

Chats

From the old roadmap (chat-data, status confirmed, seen on all, last checked 2026-09-01)
Search gaps: three things search cannot find or answer. (a) The Resume browser search matches only names, paths, notes and tags, so a phrase remembered from inside a chat finds nothing (2026-08-31; report: docs/active/investigations/2026-09-01-search-transcript-content-from-resume-browser.md). (b) Searching a long conversation cannot find text on older pages never loaded; the count should say what was searched. (c) Chat Search phase 3: per-conversation digests (resolved / open / abandoned) behind an off-by-default setting, so the "open" filter stops saying "cannot be determined yet"; taken off 1.3.1 in the 2026-09-23 triage.

From the 2026-10-16 document sweep
- Chat search phase 3 is unbuilt: digests, the open-conversation marker and the "open" filter (today it answers "cannot be determined yet"). Source: docs/active/specs/2026-08-05-chat-search-design.md

From the market gap review (2026-12-05)
Raise priority: finding a phrase inside a past chat comes first (G11, card it at higher priority). Source: market gap review, docs/active/design/2026-12-04-market-gap-review/ on branch session/market-gap-review (deck answers 2026-12-05).
