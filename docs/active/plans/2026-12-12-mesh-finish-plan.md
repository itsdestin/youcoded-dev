---
status: active
---
# Mesh: plan to finish (new manager, 2026-12-12)

Read `docs/active/design/2026-11-07-mesh-sync/DECISIONS.md` first. It beats every older doc.

## Rules for every helper
- Bar: no lost messages, no quiet wrong answers. Loud failures are OK.
- A review finding is fixed now only if it loses messages, quietly shows something wrong, or breaks a
  decision in DECISIONS.md. Everything else becomes one line in "Later" below (or a card), not a new round.
- No new features or side systems beyond DECISIONS.md. Public "open" relay mode stays parked.
- Full `verify.sh --full` only at checkpoints (before a review and before showing Destin), run alone with `nice`.
  Between rounds: targeted tests, tsgo, lint.
- Destin sees only what a normal user would notice, checked against DECISIONS.md first. No re-asks.
- Never touch his live app. Test copies only (`run-dev.sh` with its own profile/offset).

## Phase 1: real two-computer test (target: a few days)
1. Bring current master into the branch (10 conflicting files) so the test runs on near-final code.
2. Rig: test relay runs locally on the Z13, reachable over Tailscale. Desktop is
   woken over the network (`~/system/tools/wake-desktop.md`). One test copy of the app on each machine.
3. Script: pair; chats in step both ways; watch/type a reply live from the other machine; close-everywhere;
   move a chat (with confirmation); offline device then catch-up; "Enable sync and download" a project;
   sleep the desktop mid-reply; quit mid-sync. Audit tool compares both machines after.
4. Fix what the real run finds (bar above), re-run until clean.

## Phase 2: close the gaps against his decisions (sized after Phase 1)
- Switch-over at update for EVERYONE, including GitHub-sync users (GitHub becomes one-way backup).
  The build currently refuses them: that contradicts DECISIONS.md §8.
- Same-wifi direct and the always-on device (super-host) out of test-only: release waits for them (§8, §9).
- Phone at full parity (§2): Android today has key storage and QR only. Largest piece.
- Windows/macOS checks (VMs on the Z13). Versions/forks screens (still open with Destin).
- Production relay: needs Destin's word on cost (Cloudflare paid plan) before anything goes live.

## Phase 3: release
Wording pass on real screens, after-walkthrough, Destin's "merge".

## Progress log
- 2026-12-12: master merged (00742508c). GitHub-sync users now switch over: push-only backup to
  `mesh-backup/<device>`, restore reads main + branches, self-heal after repair (ghswitch). Remote access hidden
  when Devices is on unless it is enabled. Run 1 on two real machines: core passed (pair, list, watch, type,
  approve, close-everywhere, offline catch-up, desktop sleep, audit match). Found and fixed: watching created an
  empty project folder (blocked project sync); "Continue here" skipped its confirmation and sign-in check;
  empty device needed reload; combine question with nothing to combine; watcher mode footer. Run 2 on 974df8d36.
- Needs UI (deck): Restore from GitHub, backup status line, "last sync failed" notice, DRAFT sentences.
- Desktop test copy has no Claude sign-in until Destin signs in there (claude auth login).

## Later (not blocking)
- Rollback from the new system to old sync is unwired; `setOldSyncPullOff(false)` now stops the push-only engine.
- Hostile-paired-device speed/fairness (card #305). 3 GB first-copy main-thread pause profiling.
- Worker public "open" mode (built, parked, isolated).
