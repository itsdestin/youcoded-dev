---
paths:
  - "**/desktop/src/main/harness/permission-store.ts"
  - "**/desktop/src/main/harness/native-session-host.ts"
  - "**/desktop/src/shared/permission-types.ts"
  - "**/desktop/src/renderer/components/PermissionsSection.tsx"
  - "**/desktop/src/renderer/components/permissions/**"
last_verified: 2026-12-21
verify:
  - path: youcoded/desktop/src/main/harness/permission-store.ts
    contains: "removeProject"
  - path: youcoded/desktop/src/main/harness/native-session-host.ts
    contains: "revokeRule"
  - path: youcoded/desktop/src/main/harness/native-session-host.ts
    contains: "nativeStoreSlug"
  - path: youcoded/desktop/src/shared/permission-types.ts
    contains: "StoredProject"
  - path: youcoded/desktop/src/renderer/components/PermissionsSection.tsx
    contains: "NOT A CONTROL"
  - path: youcoded/desktop/src/renderer/components/permissions/describe-rule.ts
    contains: "describeRule"
  - path: youcoded/desktop/src/shared/backend-contract.ts
    contains: "PERMISSIONS_REMOVE_PROJECT"
  - path: youcoded/desktop/src/main/ipc/permissions.ts
    contains: "revokeProject"
  - path: youcoded/desktop/src/shared/permission-types.ts
    contains: "specialist[?]: string"
  - path: youcoded/desktop/src/shared/permission-types.ts
    contains: "match[?]: 'exact' [|] 'glob'"
  - path: youcoded/desktop/src/shared/permission-types.ts
    contains: "export function sameRule"
  - path: youcoded/desktop/src/main/harness/permission-store.ts
    contains: "sameRule[(]r, rule[)]"
  - path: youcoded/desktop/src/shared/subject-glob.ts
    contains: "BOUNDED_RUNG_VETO"
  - path: youcoded/desktop/src/shared/bash-grant-shapes.ts
    contains: "HOSTILE_CORPUS"
  - test: youcoded/desktop/tests/always-allow-grant-shapes.test.ts
  - test: youcoded/desktop/tests/subject-glob.test.ts
  - test: youcoded/desktop/tests/permission-store.test.ts
  - test: youcoded/desktop/tests/native-host-control.test.ts
  - test: youcoded/desktop/tests/permission-settings.test.tsx
  - test: youcoded/desktop/tests/describe-rule.test.ts
  - test: youcoded/desktop/tests/bridge-surface.test.ts
---

# "Always allow" grants and Settings → Permissions

Grants persist to `~/.youcoded/permissions.json`; Antigravity chats use `antigravity:<hash>:<folder>` keys. Depth: `youcoded/docs/native-runtime.md`, `youcoded/docs/antigravity.md`, `docs/archive/specs/2026-08-11-native-permissions-management-ui.md`.

- **Revoke only through `NativeSessionHost.revokeRule`/`revokeProject`.** `PermissionStore.remove*` is disk-only and live sessions keep granting. Guard: `native-host-control.test.ts`.
- **Key by project slug, never cwd** (the slug collapses `:`, slashes and spaces). `remember()` writes `{...existing, cwd, rules}`, never `{rules}`. Guard: `permission-store.test.ts`.
- **A rule's identity is (tool, pattern, action, match, specialist)**; every comparison goes through `sameRule()` (absent `match` = `'exact'`). Writes stamp `v: 2`.
- **`false` from remove/revoke means the list was stale:** keep the row and say so.
- **The mode block on the screen is prose, never a control** (mode is per conversation). Guard: `permission-settings.test.tsx`.
- **`CROSS_PROJECT_SLUG` is the only non-project key**; only `isCrossProjectRule` routes into it, and revoking on it clears every live session.
- **WebFetch's subject is the site key** (`shared/site-key.ts`), never the URL; only Ask first adds the ask, and a helper's WebFetch ask is not turned into an allow. Guards: `harness-session-tools`, `site-key`.
- **`permissions:*` channels are not gated on `native.supported`** (that would block revoke from a phone). Guard: `bridge-surface.test.ts`.
- **`ruleMatches` (`shared/subject-glob.ts`) is the only decision matcher.** Wildcard Bash grants never cross a shell operator or admit `BOUNDED_RUNG_VETO`; do not apply those narrowings to the deny-list. `bashGrantOptions` offers only options covering the command; a wide one must admit nothing in `HOSTILE_CORPUS`. Guards: `subject-glob`, `bash-grant-shapes`.
- **"Commands that never ask"** (`shared/safe-readonly-commands.ts`) is an allowlist of exact flag spellings, in Ask first and Auto edit only. Deny-list, remembered rules and Bash floors still apply, and `tools/readonly-guard.ts` must pass (missing checks = ask). A new command needs a hostile-corpus entry in `which-commands-are-safe.test.ts`.
