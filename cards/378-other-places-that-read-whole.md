---
id: 378
title: Other places that read whole files or draw full-size pictures and can freeze the app
stage: explore
tags: perf, performance, desktop, bug
related: 104, 93, 101
branch: 378-other-places-that-read-whole
created: 2026-12-21
why: Sweep 2026-12-21 (read-only, after the Files-pane picture fix on session/perf-recorder-thumbs). Same freeze classes: whole-file read + base64 on the engine thread, decode loops on the page, full-size pictures for small display, no limit on how many at once, no cache. Ranked: (1) Office documents: open reads the whole Editor.bin and base64-encodes it on the engine; EVERY autosave sends the whole file back as base64 (cap 1 GB; a real workbook's was 104 MB) - office-commands.ts:398,413-418,580-587,659, office-recovery.ts:249. (2) Resuming a native chat with pictures: synchronous readFileSync of every picture in history on the engine, possibly twice (image-support.ts:169-176 via native-session-host.ts:3478-3482). (3) Opening a picture/PDF/docx/xlsx in the viewer: same base64 pipeline (useArtifactBytes.ts, up to 50 MB; the thumbnail fix added a raw-bytes option it can reuse). (4) PDF viewer draws every page at once and again on each zoom (PdfView.tsx:134-214). (5) HTML preview inlines up to 40 local assets at once via base64 and a per-character string loop (html-inline-assets.ts:68-83). (6) Phones: base64 + JSON of whole files for previews (remote-server.ts:1452-1465, 10 MB cap) and the phone builds uploads with a per-character loop before the size check (remote-shim.ts:2192-2197, 25 MB). Smaller: buddy screen capture and clipboard paste PNG encode on the engine (ipc/buddy.ts:126-139, ipc/shell.ts:106-123), Copy image (picture-actions.ts), Pages pictures, browser screenshots, theme/skill publish, AttachmentChip/MarkdownContent full-size images without decoding=async. Checked fine: browser panel screencast, wire-adapter image cache, theme protocol, xlsx/docx parse workers, marketplace grid.
work: session/perf-recorder-thumbs
---
Progress
Done: On session/perf-recorder-thumbs (PR #870, FINAL PASS b7a7c8d88): viewers raw bytes; PDF draws near view; resume preloads pictures async; phone binary frames + size-first uploads; Office accepts/returns bytes (app side); guard tests/whole-file-text.test.ts
Next: Ship youcoded-office branch perf/editor-bin-bytes (5079faf) as a release + bump office-pin.json; then HTML inline assets (item 5) and the smaller items
Blocked: nothing.

Chats
- 2026-12-21 session/perf-recorder-thumbs: Fixed items 1-4 and 6 (Office app side + add-on branch, resume pictures, viewers raw bytes, PDF near-view drawing, phone binary frames) + guard
