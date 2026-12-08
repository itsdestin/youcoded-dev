---
id: 304
title: Claude Code workflows: live progress in chat and the status bar, like the old Plans card
stage: explore
tags: claude-code-integration, specialists, chat, feature
related: 74, 281, 302
branch: 304-claude-code-workflows-live-progress
created: 2026-12-04
why: 2026-12-04: Destin: "youcoded doesn't really know how to handle ... claudes workflows"; "need to think through how active worflows are displayed, and how this overlaps/interacts with existing subagents/specialists chips"
work: session/cc-workflows-messaging
---
Progress
Done: Branch session/cc-workflows-messaging: a finished Workflow card now shows its result and hides the script behind a closed 'Script' section (before: raw script JSON + Claude Code's launch receipt, result never shown). Measured live with a free fake-API run (Claude Code 2.1.336): Claude Code first asks 'Run a dynamic workflow?' listing phases and each agent; while running it writes <session>/subagents/workflows/<runId>/journal.jsonl live ('launched', then 'started' and 'result' per agent with label, phase, agentId) beside each agent's transcript; the launch result carries runId, workflowName, summary, transcriptDir. Today a running workflow appears in NEITHER status-bar chip (the Subagents chip counts only Agent cards; the helper watcher skips subagents/workflows/).
Next: Design deck (Destin chose design-first): the in-chat card while running (phases with each helper ticking off, modelled on the old Plans card on feat/specialists-plans-ui: StepRow list, status glyphs, child helpers reusing AgentSections) and how a workflow shows in the status bar (inside the Subagents chip, its own chip, or neither). Also: the 'Run a dynamic workflow?' approval card for people not in bypass mode; Stop from the card; resume after a restart (resumeFromRunId). Relates to #74 (Plans folded into a workflow builder, unanswered).
Blocked: nothing.

Chats
- 2026-12-04 session/cc-workflows-messaging: workflow result card; design deck for live progress
