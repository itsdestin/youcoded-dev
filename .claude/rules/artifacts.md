---
paths:
  - "**/desktop/src/main/artifacts/**"
  - "**/desktop/src/renderer/components/project-view/**"
  - "**/desktop/src/renderer/components/SessionDrawer.tsx"
  - "**/desktop/src/renderer/components/artifact-views/**"
  - "**/desktop/src/renderer/state/artifact-tracker.ts"
  - "**/desktop/src/renderer/state/artifact-tool-use-tracker.ts"
  - "**/desktop/src/renderer/state/ArtifactContext.tsx"
  - "**/desktop/src/shared/artifacts/**"
last_verified: 2026-11-19
verify:
  - test: youcoded/desktop/tests/artifacts/artifact-tool-use-tracker.test.ts
  - path: youcoded/desktop/src/main/artifacts/artifact-store.ts
    contains: "appendVersionsDirect"
  - path: youcoded/desktop/src/main/artifacts/read-binary-access.ts
  - path: youcoded/desktop/src/main/artifacts/visible-artifacts.ts
  - path: youcoded/desktop/src/main/artifacts/import-file.ts
    contains: "MOVE_SOURCE_NOT_REMOVED"
  - test: youcoded/desktop/tests/artifacts/importing-a-file.test.ts
  - test: youcoded/desktop/tests/chat-list-drawer.test.tsx
  - test: youcoded/desktop/tests/watch-hub.test.ts
  - test: youcoded/desktop/tests/files-tab-live-refresh.test.tsx
  - test: youcoded/desktop/tests/ProjectView.test.ts
  - path: youcoded/desktop/src/main/artifacts/cas-write.ts
    contains: "mutateFileUnderLock"
  - path: youcoded/desktop/src/main/artifacts/write-authorization.ts
    contains: "isAbsoluteRecorded"
  - path: youcoded/desktop/src/shared/artifacts/migrate-relative-externals.ts
  - test: youcoded/desktop/tests/migrate-relative-externals.test.ts
  - path: youcoded/desktop/src/shared/artifacts/canonicalize.ts
  - path: youcoded/desktop/src/renderer/components/artifact-views/BinaryContent.tsx
  - test: youcoded/desktop/tests/artifacts/read-binary-access.test.ts
  - test: youcoded/desktop/tests/artifacts/visible-artifacts.test.ts
  - test: youcoded/desktop/tests/artifacts/canonicalize.test.ts
  - test: youcoded/desktop/tests/artifacts/cas-write.test.ts
  - test: youcoded/desktop/tests/bridge-surface.test.ts
  - test: youcoded/desktop/tests/missing-artifacts-cache.test.tsx
  - path: youcoded/desktop/src/renderer/hooks/useMissingArtifacts.ts
    contains: "never cleared before"
  - test: youcoded/desktop/tests/deliverable-auto-open.test.ts
  - test: youcoded/desktop/tests/deliverables-card.test.tsx
  - path: youcoded/desktop/src/renderer/state/deliverable-auto-open.ts
    contains: "FRESH_WINDOW_MS"
  - path: youcoded/desktop/src/shared/artifacts/types.ts
    contains: "'delivered'"
  - test: youcoded/desktop/tests/artifacts/sidecar-cache.test.ts
  - test: youcoded/desktop/tests/project-file-discovery.test.ts
  - test: youcoded/desktop/tests/artifacts/editable-path-policy.test.ts
  - test: youcoded/desktop/tests/artifacts/write-authorization.test.ts
  - path: youcoded/desktop/src/main/artifacts/folder-listing.ts
    contains: "listFolderPage"
  - test: youcoded/desktop/tests/artifacts/folder-listing.test.ts
  - path: youcoded/desktop/src/shared/artifacts/editable-path-policy.ts
    contains: "export function privateForRecordTrust"
---
# Artifact Viewer (Session Drawer + Project View)

Per-project sidecars + a central index track every file Claude touches; I/O is main-process via `window.claude.artifacts.*`. **Depth: `youcoded/docs/artifacts.md`; guards = frontmatter `verify:` tests.**

## Concept split
- **ONE Files tab, ONE section**. In-folder artifacts are UNDIFFERENTIATED — never badge or re-split. **Never re-add an `External Artifacts` section.**
- **`LIST_ALL_FILES` is NOT pure discovery** — `projectAllFiles()` UNIONS tracked internal artifacts discovery missed. Keep the union; no allowlist.
- **`trackedArtifacts()` is the SOLE tracked-visibility decider.** Order: INCLUDED → EXCLUDED hidden → internal with ≥1 non-`read` version; externals hidden unless pinned. Include/exclude paths are canonical ABSOLUTE — canonicalize BOTH sides.
- **`+ Add file` IMPORTS (Move/Copy), it does not pin.** It reuses `authorizeArtifactWrite` **without** `confirmed`; `.youcoded-import-*.part` temps are filtered from discovery AND sync `DEFAULT_IGNORES`.
- **Discovery** (search/filter/counts only) stops at nested repos, is bounded, never persists `discovered:true`.
- **Live refresh watches only what is on screen** (`watch-hub.ts`); own writes use `ownWrite(realPath)`.
- **Browsing is `artifacts:list-folder`**: one folder, paged, uncapped; unreadable → `<ErrorState>`.

## Recorded paths
- **A RELATIVE recorded path is INTERNAL** (`resolveTrackedPath` step 3); a `..` one stays external and is trusted only via `judgeRelativeRecord`: inside its project or a saved folder strictly below home, never a `privateForRecordTrust` path; else an honest code (`missing`/`protected-path`/`outside-projects`/`not-in-home-project`/`record-unreadable`). `absolutePath` is contractually ABSOLUTE — `isAbsoluteRecorded` guards **five** sites: `get`, `save`, `check-existence`, `countArtifacts`, `renameArtifact`.
- **`runSidecarMigration` repairs legacy records on open**, gated on `reclassified === 0`, never `$schema`; it must never throw into a read handler.
- **`canonicalize()` is the sole source of truth for path equality** (one fixture).

## Paths & counts
- **Project list = saved folders (`youcoded-folders.json`), NOT the central index.** `buildSavedFolderProjects` reuses an index entry by canonical path, else synths one whose `id` IS the path (traversal-guarded).
- **Two single-source count helpers:** `countArtifacts` vs `countAllFiles` — never recompute inline. `countArtifacts` drops orphans (`fs.access`); `countAllFiles` is raw discovery (`artifacts/projects-index.ts`).

## Concurrency
- **`casWrite` uses a mkdir-based lock** (bare CAS = TOCTOU data loss); central-index writers use `mutateFileUnderLock`. `appendVersion` retries CAS 5× — never add a second loop.
- **Append path is burst-safe**: per-project queue, `*Coalesced` helpers, one tracker refresh, dedupe on `(sessionId, toolUseId)`. Never call `appendVersionsDirect` from a handler.
- **Every read goes through `readSidecarShared`; only mutate-and-write paths call `readSidecar`**. ONE parsed copy per project, **READ-ONLY**; `casWrite` head-probes 4 KB.

## Binary viewers & security
- **`artifacts:read-binary` is GUARDED** (`read-binary-access.ts`): project roots + tracked externals only; secret dirs refused even inside roots; 50MB gate. Viewers use it, never `fetch('file://…')`.
- **`artifacts:get`/`save` enforce the D5 write boundary in MAIN** (ONE fixture, SYMLINK-RESOLVED): `.git`/`.youcoded`/credentials never writable; `.claude` + `.env*` need `confirmed`; the renderer only MIRRORS it. Save carries `baseMtimeMs`.
- **All binary viewers go through the `BinaryContent` shell**; `ViewerErrorBoundary` wraps the render. xlsx = **ExcelJS, not SheetJS**.

## UI invariants
- **Filepath pills ALWAYS open the artifact viewer, NEVER Project View** — session→`artifacts:resolve-path`→artifactify (desktop). A short path not in the chat's folder is also looked for beside that chat's own files (computer windows only); several matches are listed, never guessed.
- **Project View re-homes to the FOCUSED conversation's project on every open** — `matchProjectByPath(projects, activeSessionCwd)` → else `projects[0]`. It deliberately does NOT restore the last selection; cwd rides a REF, never a dep.
- **Drawer state is per-session keyed by `sessionId`**, labels SESSION-scoped; layout-level. Status glyphs (`●◐○`) BANNED. `.youcoded/` auto-gitignored.
- **`showDeletedArtifacts` is SESSION-DRAWER-ONLY — deliberate** (a tombstone, not a recovery path). Cross-device-SYNCED — don't delete the "unused" flag.
- **`EXCLUDE` has NO renderer caller** (legacy round-trip only); in-folder files can't be excluded.
- **The Android app runs this same backend**: no Kotlin mirror to keep in step.
