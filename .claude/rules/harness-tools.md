---
paths:
  - "**/desktop/src/main/harness/tools/**"
  - "**/desktop/src/main/harness/injection/**"
  - "**/desktop/src/main/harness/mcp/**"
  - "**/desktop/src/main/harness/skills/**"
  - "**/desktop/src/main/harness/search/**"
  - "**/desktop/src/main/mcp-reconciler.ts"
  - "**/desktop/src/main/harness/shell-registry.ts"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/main/harness/tools/rm-target.ts
    contains: "destructiveRmVerdict"
  - path: youcoded/desktop/src/main/harness/tools/bash-secret-paths.ts
    contains: "checkPathGuard"
  - test: youcoded/desktop/tests/rm-target.test.ts
  - test: youcoded/desktop/tests/bash-secret-paths.test.ts
  - test: youcoded/desktop/tests/shell-words.test.ts
  - path: youcoded/desktop/src/main/harness/tools/guards.ts
    contains: "toPosix"
  - path: youcoded/desktop/src/main/harness/tools/bash.ts
    contains: "rebaseReportedCwd"
  - path: youcoded/desktop/src/main/harness/shell-registry.ts
    contains: "SIGTERM"
  - test: youcoded/desktop/tests/shell-registry.test.ts
  - test: youcoded/desktop/tests/bash-background.test.ts
  - path: youcoded/desktop/src/main/harness/tools/grep.ts
    contains: "path-separator"
  - test: youcoded/desktop/tests/harness-tools-core.test.ts
  - path: youcoded/desktop/src/main/harness/skills/skill-catalog.ts
  - path: youcoded/desktop/src/main/harness/tools/skill.ts
  - path: youcoded/desktop/src/main/harness/injection/path-triggers.ts
    contains: "paths:"
  - path: youcoded/desktop/src/main/harness/injection/injection-budget.ts
    contains: "truncated"
  - test: youcoded/desktop/tests/skill-catalog.test.ts
  - test: youcoded/desktop/tests/skill-tool-gating.test.ts
  - test: youcoded/desktop/tests/injection-budget.test.ts
  - test: youcoded/desktop/tests/path-triggers.test.ts
  - test: youcoded/desktop/tests/rule-injection.test.ts
  - test: youcoded/desktop/tests/send-user-file-tool.test.ts
  - path: youcoded/desktop/src/main/harness/tools/arg-errors.ts
    contains: "unknown parameter"
  - path: youcoded/desktop/src/main/harness/pdf-text.ts
    contains: "serialized"
  - path: youcoded/desktop/src/main/harness/tools/write.ts
    contains: "detectOmissionPlaceholder"
  - test: youcoded/desktop/tests/tool-arg-errors.test.ts
  - test: youcoded/desktop/tests/native-tools-polish.test.ts
  - test: youcoded/desktop/tests/read-pdf.test.ts
  - test: youcoded/desktop/tests/ask-user-question-card-other.test.tsx
  - path: youcoded/desktop/src/main/harness/tools/send-user-file.ts
    contains: "permissionSubject: [(][)] => undefined"
  - path: youcoded/desktop/src/main/harness/mcp/mcp-registry.ts
    contains: "secretRef"
  - path: youcoded/desktop/src/main/harness/mcp/mcp-client.ts
    contains: "stderr: 'pipe'"
  - path: youcoded/desktop/src/main/harness/mcp/mcp-manager.ts
  - path: youcoded/desktop/src/main/harness/mcp/mcp-tools.ts
    contains: "permissionSubject"
  - path: youcoded/desktop/src/main/mcp-reconciler.ts
    contains: "_youcodedOwnedMcpServers"
  - test: youcoded/desktop/tests/mcp-registry.test.ts
  - test: youcoded/desktop/tests/mcp-client.test.ts
  - test: youcoded/desktop/tests/mcp-manager.test.ts
  - test: youcoded/desktop/tests/mcp-tools.test.ts
  - test: youcoded/desktop/tests/mcp-gating.test.ts
  - test: youcoded/desktop/tests/mcp-reconciler.test.ts
  - test: youcoded/desktop/tests/mcp-startup-wiring.test.ts
---

# Native tools, web tools, skills, injection, MCP

Depth for every bullet: `youcoded/docs/native-runtime.md`. Sessions: `native-runtime.md`.

## Core tools (guards: `harness-tools-*`, `shell-registry`, `bash-background`)
- **File guards are honest friction, not a security boundary.** `doas`/`su`/`pkexec`/`run0` are refused; three floors force an ask under every rule (`rm-target.ts`, `bash-secret-paths.ts`, `admin-command.ts`); only admin consent waives the admin one.
- Bash keeps only cwd across calls; leaving `ctx.cwd` is reverted and announced. File tools and PowerShell are stateless.
- Tools emit forward slashes (`toPosix()`); check containment before `rebaseReportedCwd()`; never canonicalize `ctx.cwd` (permission key). Fails only on Windows/macOS CI.
- Schemas are `.strict()` (MCP passes through); PDF extraction is serialized; Write refuses omission placeholders.
- Tools declare what they omitted (`bounds`); `composeNotice` renders it, never hand-written truncation prose.
- Background Bash is host-owned per session: tree kill (SIGTERM then SIGKILL), a time limit hands off rather than kills (except a leading `sleep`), stdin closed.

## Web (guards: `net-guard`, `web-fetch-tool`, `search-*`)
- Follow redirects manually and re-validate every hop (SSRF); never `redirect:'follow'`.
- Keep WebFetch's `MAX_TAGS`/`MAX_DEPTH` guard (Readability is quadratic).
- A DDG `202` is rate limiting: never retry.
- Search keys: `secretRef` only; `search:test` never throws.
- AskUserQuestion uses the permission-ask rail; `formatAnswers` is total; a human dismissal ends the turn.

## Skills and injection
- Injection is messages, never a prompt edit (`prompt-assembly.ts` stays byte-stable for the KV cache).
- Injected content is bounded by the profile and says when truncated.
- One AGENTS.md (else CLAUDE.md) per folder from root to cwd; sizing is fixed at session start (`setBinding` does not redo it).
- `Skill` is attached only when the profile affords its catalog; a rule with no `paths:` is skipped, never global.

## MCP (guards: the `mcp-*` suites)
- Secrets never enter `mcp.json`.
- Attach whole servers in registry order, dropping from the end.
- Grants are per tool; a server's `readOnlyHint`/`destructiveHint` are ignored.
- Keep `stderr: 'pipe'`.
- Projection into `~/.claude.json` never overwrites an entry not listed in `_youcodedOwnedMcpServers`.
