# Code review — lighter effects (card #351), branch session/cpu-drawing-perf

Reviewer: fresh agent, brief `scripts/ui-review/code-reviewer.md`. Diff: `origin/master...HEAD` in `youcoded/` (28 files) plus the workspace rules.

## verify.sh summary (the implementing session's run, `/tmp/claude-1000/s/482980371072/scratchpad/verify2.log`, exit=1)

```
PASS  types (tsgo --noEmit)
PASS  types in tests/
PASS  tests (related)
PASS  dead code (knip)
PASS  lint (oxlint)
PASS  design lint (oxlint --max-warnings ratchet)
PASS  invariants (ast-grep)
PASS  silent catches (R-1 frozen list)
PASS  stale notes
FAIL  screens open (shoot --check)  — 362 of 762 screens "NOT TAKEN — Script not found" (all dev/toast#n-*, tour/*, ...)
PASS  journeys (click paths)
1 check(s) failed.   machine load: 65.57 at start, 25.41 at end, on 32 threads
```
The two screens this branch adds (`chat/lighter-offer`, `chat#reduced-effects`) are `ok` in screens.log (lines 143-144). The failure is "Script not found" on screens this branch does not touch; the machine was at load 65 for the run. I did NOT confirm it is pre-existing or load-caused (no second run, per brief): see F6.

## Findings (most severe first)

- F1 accepted — the offer now asks only after the first frame and an idle moment (≤3 s). — youcoded/desktop/src/renderer/components/LighterEffectsOffer.tsx:35-48 (and header comment line 7) — W-4 row "the window waits until the chat screen has drawn before it appears" is not implemented: the effect asks main as soon as `StartupNotices` mounts (App.tsx:4740, unconditional, no "first screen drawn" signal) and opens the Dialog the moment the claim returns; the header comment "Checked once the app has drawn" is untrue — confirmed by reading the whole component (no wait, no idle callback, no first-paint hook) and `rg` for any such gate. On a computer drawing in software the dialog can land during start-up, the exact delay Destin's row promised to avoid.
- F2 rejected — the claim is lost only when the effect is torn down: Reduce visual effects switched on, or the window closing; showing the offer would be wrong in both. — youcoded/desktop/src/renderer/components/LighterEffectsOffer.tsx:41-46 with src/main/drawing-status.ts:49-53 — the once-per-launch claim is spent in main before the renderer knows it will show: if the effect is torn down while `perf.drawing({claim:true})` is in flight (`reducedEffects` flips, App unmounts, window closes), `cancelled` is true, `setOpen` is skipped, and no other window or later ask can ever claim again, so the offer is lost for the whole launch. Read the call chain; not reproduced (no StrictMode in the app, so only a rare race). PLAUSIBLE
- F3 accepted — tests for solid panels/bubbles/terminal (seen red) and the stopped update-chip pulse. — youcoded/desktop/tests/ (no file) — W-1 row "Reduce visual effects makes bubbles, panels, the frame, popups and the terminal fully solid" has no pinning test: `tests/theme-engine.test.ts` is unchanged, nothing asserts `applyThemeToDom(theme, true)` sets `--panels-opacity` / `--bubble-opacity` / `--terminal-xterm-opacity` to 1, `computeTerminalSurface(bg, true)` returns opacity 1, or that `update-chip-glow` stops under `[data-reduced-effects]`. Confirmed with `rg` over tests for `reducedEffects`, `update-chip-glow`, `spriteFor` (only the unrelated custom-css test matches). Today's passes prove none of it; a later edit to theme-engine could silently bring the see-through panels back.
- F4 accepted — the performance:drawing handler is tested (no claim unless asked, claim once). — youcoded/desktop/tests/lighter-effects-offer.test.tsx:96-99 — the "phones answer graphics chip" test reads remote-shim.ts as text and regex-matches one source line, so it tests spelling, not behaviour; and nothing tests the `performance:drawing` handler in src/main/ipc/app.ts (`claim: true` returns `claimed` once, `claim` absent never claims) — only `claimDrawingOffer()` itself is covered (drawing-status.test.ts). Confirmed by reading both tests; the channel-table count test only counts the entry.
- F5 rejected — the panel keeps its frost as approved; one small panel, not the whole window. — youcoded/desktop/src/renderer/components/ui/Dialog.tsx:298 + styles/globals.css:1374 — `dimOnly` removes the scrim's blur only; the dialog panel itself is a `.layer-surface` that theme-engine gives its own `backdrop-filter` on glass themes, so a frosted surface still sits over the moving particles while the offer is open (the exact cost W-4 says it avoids). Small area, so likely minor; not measured. PLAUSIBLE
- F6 already handled — the unshot screens are being retaken alone. — verify.sh `screens open (shoot --check)` is red in the supplied run (362 "Script not found") — project rules say a failing check is fixed when found, never waved through; I could not tell whether it is caused by this branch (new screen scripts are `ok`), by origin/master, or by the load-65 machine. Needs one clean re-run (or the same check on origin/master) before this branch can be called green. PLAUSIBLE
- F7 accepted — one extra re-check 15 s after start. — youcoded/desktop/src/main/drawing-status.ts:30-41 — the start-up answer depends on Chromium having decided compositing by the time the first window asks, and the later correction relies on `gpu-info-update` / `child-process-gone`; if Chromium reports the software fallback without either event after the window's first ask (it was still "enabled" then), `last` already equals the new answer or no event fires and the offer never appears that launch. I could not reproduce or find the Electron guarantee in the docs available here; the dev switch `YOUCODED_SOFTWARE_DRAWING=1` (main.ts:1352) decides at startup so it will not exercise this path. PLAUSIBLE
- F8 rejected — sub-pixel size difference in the earlier particle change; not visible. — youcoded/desktop/src/renderer/components/ThemeEffects.tsx:20-35 — nit-level: sprite canvas is `ceil(size)` wide but the image is drawn into it at `size` and then copied at its natural size, so a fractional-size particle is drawn up to 1 px larger than before the change and sub-pixel-offset; canvas is in CSS pixels (width = innerWidth, line 216) so no hi-DPI blur. Read only. PLAUSIBLE

## Checked and found fine
- Four-piece frame glass revert: no `--device-px`, `--glass-reach` or `chrome-glass__piece` anywhere in the workspace outside archives (`rg`); `App.tsx`, `useChromeMeasurements.ts`, `globals.css` chrome hunks are absent from the branch diff; `docs/renderer-chrome.md` carries only the new Reduced-effects / offer text. Nothing half-reverted. `performance.md` item 9 and the `STREAM_REDRAW_TARGET_HZ = 30` code agree.
- Parity for `performance.drawing` / `onDrawingChanged`: preload, remote-shim (fixed "no" answer, phones refused anyway by `desktopOnly`), mock-shim, `IPC` constants, `AppChannelTypes`, channel-table count (131) all present; typecheck, ipc tests and knip pass. No Android-side change needed: the app handles `performance:*` only through the shim (`rg` over `app/src` found nothing).
- `.layer-scrim.layer-scrim--dim-only` ties specificity with theme-engine's `.layer-scrim[data-blur-background]` rule but uses `!important`; it wins.
- Main process: the new IPC handler is synchronous and cheap (`getGPUFeatureStatus`); the 2 s debounce timer is single and cleared; no hot-path cost. Listener count: one app-level `child-process-gone` + one `gpu-info-update`, registered once in `whenReady`.
- Reduced-effects opacity changes are limited to `applyThemeToDom` and `computeTerminalSurface` (the only caller); the doc comment that said the floor is not lifted was rewritten.

## Not covered
- No runtime run of a dev instance (no `YOUCODED_SOFTWARE_DRAWING=1` launch), so F1/F2/F7 are read from code only.
- Did not diff the workspace `scripts/perf-lab/*` and `no-hand-rolled-setting-row-toggle.yml` changes beyond confirming the rule exemption matches the new `LighterEffectsOffer.tsx` count of 1.
- Did not rerun `shoot --check` or check origin/master for the `Script not found` failure (F6).
- Look of the solid themes (14 themes sheet) is a visual check, not reviewed here.

Disagreement with the approved design: none worth blocking; the global 30-redraw cap (W-1 "thirty") changes what every user sees while text streams, not only slow computers, but it is an explicit row Destin ticked.
