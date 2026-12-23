---
id: 386
title: Reviewing changes: some failed Git actions show no message
stage: explore
tags: projects, github, bug
vision: projects.folder.review
branch: 386-reviewing-changes-some-failed-git
created: 2026-12-23
why: Destin, 2026-12-22: save it as an item, don't fix it now. When including a file or committing fails before Git can answer (the request itself breaks), the button just stops and nothing is said. A refusal from Git itself does show its message. Cause: run() in GitReviewView.tsx has no catch. Read in the code, not reproduced; found during the cleanup (youcoded#886).
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
