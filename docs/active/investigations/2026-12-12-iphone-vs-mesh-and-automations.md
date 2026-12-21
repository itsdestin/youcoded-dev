---
status: active
card: 64
---
# iPhone vs the unmerged Mesh and Automations branches (2026-12-12)

Read-only review of `origin/session/90-pages-finish` (Pages + Automations, card #61/#90) and
`origin/session/64-mesh-sync-build` (Mesh, card #64) against `session/89-iphone-app`, done by reading diffs only
(nothing built or run). **Order: the iPhone app lands FIRST** (Destin, 2026-12-12: "automations and mesh should
wait. those are much further from ready than the iphone app"). So each of those branches handles the items below
when it merges onto a master that already has the iPhone app; both sessions were messaged this list the same day. Neither crashes the phone backend at boot or calls `process.exit` on its path.

## Pages + Automations — for that branch, when it merges

1. **Typecheck breaks on merge:** the branch adds required `Capabilities` keys `pageFiles` and `wall`;
   `IOS_LOCAL_CAPABILITIES` needs both `false` (page files use Electron's dialog; the wall needs a listener).
2. **Claude Code automations can never run on iPhone:** `automations/claude-engine.ts` starts `claude` directly,
   with no `canRunPrograms()` check and no route through the box; failure reads "not installed on this computer".
   Either run it through the box like chats (`claude-box.ts`) or hide Claude in `AutomationDetails.tsx`'s model
   picker where `programs` is false and the box is unavailable.
3. **Page-linked native automations fail:** `automations/start-automations.ts` starts the pages tool server as a
   separate program (`process.execPath`). iPhone native chats avoid this; automations need the same in-process route.
4. **Schedules only fire while the app is open:** a 30 s timer; missed runs catch up on return. A run in progress
   dies if iOS suspends or ends the app. Missed-run wording says "the computer was off". Background running needs
   push or iOS background tasks — a product decision for Destin.
5. `undici` 7 is fine on iPhone only because `ios/runtime/build-backend.mjs` aliases it to `ios-undici.ts`; keep the alias.

## Mesh — for that branch, when it merges and is switched on (off by default today)

1. **Project file sharing runs `git`** (`mesh/files/git-run.ts`) with no `canRunPrograms()` check → blocks file
   sharing on iPhone (or needs git in the box).
2. **"Restore chats from GitHub"** (`mesh/switchover/restore-github.ts`) runs git and ignores `cloudSync === false`
   → a dead-end button on iPhone.
3. GitHub backup lane (`sync-spaces/service.ts`) is git-based; probably idle on iPhone, unconfirmed.
4. Same-wifi discovery (UDP multicast) is test-only today; would need Apple's multicast entitlement.
5. Expect merge conflicts in `headless/headless-boot.ts`, `ipc-handlers.ts`, `SettingsPanel.tsx`; the branch already
   knows `host-os.ts` → `'ios'` and the iOS keychain.

## Not checked

Renderer depth; whether nodejs-mobile's OpenSSL has Ed25519/X25519 (Mesh pairing needs it — test on the phone);
whether Mesh's chat feed sees chats made in the box (their transcripts live inside the box's disk).
