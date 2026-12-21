---
id: 346
title: Security alerts left open after the 2026-12-10 triage
stage: planning
tags: security, dev-workspace
branch: 346-security-alerts-left-open-after
created: 2026-12-11
why: After the 2026-12-10 triage, 13 low-risk code-scanning alerts in app code stay open (terminal-registry random ids x3, update-service mac helper spawn, plugin-installer postInstall, openrouter-health key fingerprint, remote-shim log format, safe-json-path, write.ts/ink-select-parser/report.ts/MarkdownContent/ddg.ts text cleanup), plus dependency alerts: tar x17 and glob (build tooling only, need major versions) and unzipper via exceljs (needs an override and an xlsx-preview test). Destin approved dismissing only the test/docs group and #62 (accepted risk); these need his OK to close, or a fix. Triage notes: plugin-installer postInstall could run only from the cloned manifest at a pinned commit; safe-json-path needs a __proto__/constructor test before dismissal.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
