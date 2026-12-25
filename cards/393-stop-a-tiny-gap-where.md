---
id: 393
title: Stop: a tiny gap where an approval card can still appear, and a dead drive that keeps a chat waiting
stage: explore
tags: native-harness, permissions, bug
related: 66, 377
branch: 393-stop-a-tiny-gap-where
finish: After Stop no card appears and nothing runs, even while permissions are being read; a chat recovers by itself when a drive that stopped answering comes back.
created: 2026-12-25
why: Two minor leftovers from the review of youcoded#899 (2026-12-25). (1) runOneTool in harness-session.ts does not check for Stop after its permission check (decide, refuseBeforeAsking): Stop landing there still shows the approval card, and approving it runs the call. Shown with a deliberately slow decide. Fix: check for Stop just before asking and just before running. (2) injection/path-triggers.ts NestedInstructions.looking shares a waiting lookup: a file request that never settles, even after the drive returns, keeps every later touch of that folder waiting until Stop; reopening the chat clears it. Not seen on a real drive. Fix: drop a shared lookup after a long wait. Closing a chat during a lookup has no repo test.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
