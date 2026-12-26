---
status: active
---
# Automations across devices: one run, one device

Built in step 4 of the simplify plan (needs polish). Section D defaults are accepted by the manager and told to Destin, not his decisions.

**Short version:** he has answered nearly all of this. Automations belong to no device, one device is picked automatically, super-host first, and missed runs follow each automation's own setting. No automation code uses the Mesh yet.

## A. His decisions
Pages decks are in `/home/destin/youcoded-dev/worktrees/sessions/90-pages-finish/docs/active/design/2026-10-24-pages-finish/`.

- **Ownership** (`pages-finish-step4-done`, Q-phones, "What should a paired phone be able to do…", picked Everything): "automations shouldn't really be owned by any single device, but runnable/editable on any device (and automatic determination of which device to run on if multiple active)".
- **Today** (chat b8a574fa): "automatically determines which devices are online and picks a single device to run the automation each time".
- **Super-host** (`mesh-sync.self-hosting`, Q-4): "where automations prefer to run". He also ticked E-1 row e13, "new chats and automations prefer the super-host first".
- **Listed everywhere** (`step4-plan`, Q-devices): "at a minimum we need to sync the metadata to display the automation as existing on all synced devices". The per-device switch with a "may run twice" warning was his stopgap until "automatic automation runner selection".
- **Wait for the Mesh:** picked in `plan-b` Q-devices and `step4d` Q-devices.
- **Device off when due** (`step4`, Q-asleep): "determine per job. some might be run-on-launch, while others might just be skip or different behavvior if late."
- **Still running when due** (`step4-plan`, Q-overlap): "depend on the specific job".
- **App closes mid-run** (`pages-finish-review`, Q-closed): picked "Pick up where it stopped".
- **Conflicting edits** (chat 12-18, per Mesh `DECISIONS.md`): "yes to syncing everything"; that file records "the newer change wins".

**Agent wording only, not his:**
- "nobody chooses a device" (Mesh `DECISIONS.md`)
- "exactly-once claims via the referee" and "tie to a named runner + folder" (11-06 Mesh spec)

## B. Built today (`origin/session/polish-campaign`, `desktop/src/main/automations`)
- **Storage:** local `jobs.json`, `usage.json`, and one file per run (newest 50 kept).
- **Starts:** schedule, page button, page event, or Run now. The schedule is checked every 30 seconds while the app is open.
- **Missed** means over 5 minutes late. Several missed times count once, then run, skip, run later, or use other instructions.
- **Restart:** `recover()` resumes unfinished runs.
- **"Runs on" switches are drawn and saved, but the engine never reads them.** Syncing today's files would run a job on every device.

**The Mesh already has** (`desktop/src/main/mesh`):
- `devicesOnline()`, `isOn()` and `superHostId()`
- signed synced records, newest edit wins (`control/settings.ts`)
- a shared-folder carrier (`syncPersonalPages`)
- ask/answer with a repeat-safe request id (`new-chat.ts`)

`device-seen.ts` is only one device's own sightings. `decide.ts` settles who hosts a chat after the fact, so it can't prevent a double run.

## C. Simplest design
1. **Settings:** one synced record per automation, saved field by field, so a pause survives a text edit elsewhere. Store its time zone, or travelling devices compute different due times.
2. **Order:** super-host, then the device that ran it last, then other computers, then phones.
3. **Claim:** the key is automation + due time, or a unique press id for buttons and Run now.
   - The first device in order gets a fresh "who is on" answer, then asks every online device.
   - Any device that knows of a claim refuses.
   - It records the claim, waits until the relay, super-host or another device has stored it, then starts. `ControlLog.setting()` doesn't wait for storage today, so this needs an awaited send.
4. **Can't run it** (model, sign-in, folder, page or program missing): it passes with a reason, and the next device tries. If none can, list it as missed with that reason.
5. **Cut off:** a device that can't check doesn't run scheduled jobs. A set of one runs as today.
6. **All off:** the first device back applies the missed-run setting, after catching up on claims. If cloud caching is off, an earlier claim may sit only on an off device, so it must wait for that device.
7. **Sleep mid-run:** the run stays with its device and resumes there. No takeover.
8. **History:** run files and conversations travel by the folder carrier, stamped with their device. `recover()` must skip other devices' runs. Usage is one file per device, summed for limits; limits can lag briefly.
9. **Answer and Stop** are forwarded to the running device.
10. **Screen:** replace "Runs on" with "Ran on Laptop" per run.

**Unproven:**
- One page open on two devices may fire the same event twice.
- Whether the carrier accepts a folder under `~/.youcoded`.

**Size:** about 450–600 lines plus 300 of tests (my estimate).

## D. Truly open
1. **A device is on but can't reach the others at the due time. Wait or risk a double?** Default: wait, then treat it as missed.
2. **The running device sleeps and stays away. Should another start that run over?** Default: no; the next due time runs elsewhere, and the old run then ends as stopped.

Don't ask about super-host preference, phones, missed runs, overlap or conflicting edits. The order after the super-host is my default, worth telling him rather than asking.
