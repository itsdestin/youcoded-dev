---
status: draft
---
# Mesh sync: nothing gets stuck

Goal: you almost never have to be told that something isn't syncing. The Mesh isn't released yet, so
everything below can change without breaking anyone's installed copy.

**Types:** **A** remove the cause · **B** fixes itself; say nothing unless it lasts · **C** on purpose;
say nothing · **D** a person must act.
**Sizes:** S = one small change · M = a few days of careful work and tests · L = its own project.
**Built** = done on branch `scratch/64-nostuck`, not merged.

## Worst finds (several are worse than the 50 MB limit)

| What happens to you | Type | Size |
|---|---|---|
| A folder named "Build", "Out", "Dist" or "Target" (capital letter) stopped the **whole project** syncing from Linux or a phone, forever. | A | **Built** |
| One oddly named file or folder (only dots, a backslash, very deeply nested, a name like "git~1") stopped the whole project. | A | **Built** |
| Adding more than 256 MB of files at once (a folder of photos) to an already-synced project: they **never** arrive. It retries forever. | A | M |
| "report.txt" and "Report.txt" made on Linux or a phone: the Mac or Windows computer refuses **everything** from that device until one is renamed. Nothing tells you. | A | M |
| The computer's copy of "git" (a tool the app uses) must be very new. Current Ubuntu and Debian, and many Macs, have older ones (from memory, not checked on real machines): project sync **never starts**. | A | M |
| Apple Keynote presentations end in ".key", the same as secret key files, so they **never sync**. Nothing tells you. | A | S |
| Your own folder named "build", "out", "dist", "target" or "venv" (lower case), say a school folder called "out", silently never syncs. | A | M |

## Every reason

| Reason | Why it exists | Will an ordinary person meet it? | Type: what to do | Size |
|---|---|---|---|---|
| File over 50 MB | Limit copied from GitHub | **Often** (video, audio, designs) | A: large-file plan below | L |
| Update over 256 MB | Caps one transfer | Fairly often (photos) | A: send in several steps | M |
| Not enough room | The disk is full | Sometimes, mostly phones | **D** (it resumes by itself once there is room) | S |
| Project folder moved, renamed, deleted, or drive unplugged | We never treat "gone" as "delete everywhere" | Sometimes | B for a while, then **D** | S |
| A different or emptied folder now at that place | Same protection | Rare | Same D | – |
| Project's hidden sync record deleted | We won't adopt an unknown folder by guessing | Rare | Same D, button "Start syncing again" | exists |
| Sync stopped: other device keeps refusing | Damaged transfer or no room there | Rare | B: it retries every 5 minutes. **Built:** shown only after 30 min | S |
| Large deletion on hold | Catches a mistake half way | Sometimes | B: goes after 1 to 10 minutes. **Built:** not shown | S |
| File keeps changing | Avoids sending half a file | Rare (logs) | B: **Built:** shown only after 15 min | S |
| History repaired / repair put off | Damaged record, usually after a power cut | Rare | B: **Built:** shown only after 30 / 60 min | S |
| Announced update never arrived | Lost messages | Rare, but it gave up for good | B: **Built:** keeps asking; shown after 1 hour | S |
| Update refused as unsafe | Guards your computer against a bad file | Only through the causes above | A for the causes; the refusal stays. It is silent today | – |
| Histories don't match | Guards against mixing two unrelated folders | Rare | A: combine them, keeping both versions of anything that differs. Never recovers today. Downside: files you deleted can come back | M |
| A folder is already where the copy should go | We never write over your folder | Fairly often for developers | A: combine the two the same safe way (both versions kept) | M |
| The two other devices' copies differ | We won't guess which to copy from | Rare | B: take one, the rest arrives by syncing | S |
| Device with the project is off | Nothing is stored online | Often | B: queue the request and start when it is on | M |
| Project too big to look through (200,000 files, or 15 seconds) | Keeps the app responsive | Rare; likelier on slow phones | A: let the look take longer and show it is working | S |
| Folder too broad to share (your whole Documents, home, top of a drive) | Would copy everything you own | Sometimes, at turn-on only | C: explained when you press the button; never a lasting state | – |
| Folder already synced by the old GitHub sync | Two systems would corrupt each other | Only people using the old sync | A: hand it over when the Mesh is turned on | M |
| Shortcuts (links) | A shortcut can point anywhere on your computer | Rare | C: can't safely follow them | – |
| A folder with its own git history inside the project | git won't pick up its contents | Developers only | C for now. Carrying the files is possible later with the large-file machinery | L |
| Ignored folders (node_modules and the like) | Rebuilt by the program | Developers, harmless | C (but see the lower-case row above) | – |
| Secret files (passwords, keys) | Must never leave the device | Developers | C. Fix Keynote (above) | S |
| Names Windows can't use (a colon, "?") | Windows forbids them | Mac or Linux plus Windows: sometimes ("Notes 10:30") | C: only that file stays off Windows. Could write a look-alike name instead | M |
| Names differing only in capitals | Mac and Windows treat them as one file | Rare | A: keep one, set the other aside, sync the rest (row above) | M |
| Second copies ("name (from Laptop, date)") | Both edits are kept | Sometimes | C: nothing is stuck; the copy is right there | – |
| File can't be read or written (permissions, held open) | The system says no | Rare; Windows with Office open | B: retried each time | – |
| A file deleted elsewhere can't be moved to trash | We never erase outright | Very rare | B: retry. Today it can **reappear on your other devices** | S |
| Too many files to watch (over 50,000) | System limit | Rare | C: checked once a minute instead | – |
| Over 250,000 files | Safety cap | Very rare | C: can't remove cheaply; would need a message | – |
| Old GitHub sync: over 20,000 files at import | Old system | Rare | C: separate system, unchanged | – |
| Phone or device unable to run git (iPhone) | No way to run it | iPhone only | C: project files aren't offered there | – |
| This device removed from your set | You removed it | On purpose | C: handled by the Devices screen | – |
| Device clocks disagree | Security check | Rare | B: still syncs through the internet, only slower | – |

## What is left that needs you: two things

1. **No room.** Draft: "This device needs 3 GB more free space to finish syncing." Button: **Open storage**.
2. **Folder not found.** Draft: "YouCoded can't find this project's folder on this device." Button:
   **Choose folder**. (This button does not exist yet; size M.)

If we don't fix the old-git problem, it becomes a third.

## Large files

### What actually stands in the way (not GitHub)

1. **History keeps every version forever.** Measured with a 400 MB video: history 421 MB. Change 1 MB
   of it: history 843 MB. Edit a 2 GB video five times and it costs about 12 GB on **every** device.
2. **Memory.** Packing that 400 MB file used 825 MB of memory. When a file arrives, the app loads all
   of it into memory to write it out, and gives up above 512 MB.
3. **One update can't exceed 256 MB.**
4. **Speed through our relay** tops out near 9 MB a second (4 GB: at least 8 minutes, and your own
   upload speed is usually the real limit). Faster on home wifi.
5. **Cost to us is tiny:** roughly 150 to 250 billed requests per GB; the free allowance is 100,000 a
   day. Cloudflare's price page lists no data charge. (Worked out from the price list, not measured.)

Just raising the number would fail on 1 to 3.

### Recommendation

Files over about **10 MB** stay out of history. History holds only a small note (the file's fingerprint
and size). The file itself travels directly between devices with the machinery we already use to copy a
whole project (up to 32 GB, picks up where it stopped). Each device keeps **one** copy: the file in your
folder.

What you would experience:
- Videos sync like anything else, any size you have room for.
- A big file appears **only when it has fully arrived**. Until then you see the old version, or nothing.
- It arrives only while a device that has it is on. Small files don't wait for it.
- **Both devices change it:** you get both, one renamed, as with small files.
- **Delete:** it goes to the trash on the other devices, as today.
- **Replace:** the old version on the other device goes to its trash, so you can get it back. Trash uses
  disk space until emptied.
- **No history of old versions** of big files beyond the trash. That is the price of not filling disks.
- Half-finished download: continues later. If the file changed meanwhile, it starts over.
- If the only device with a new file is lost before others fetch it, it is lost (same as today).
- **Old GitHub sync:** unchanged; still skips files over 50 MB. Daily Drive/iCloud backup unchanged.
- **A device on an older version of the app:** it would see the small note instead of your video.
  Building this **before the Mesh is released** removes that problem. Later, it needs a "both devices
  must understand large files first" check.

Not chosen:
- **Raise the limit only:** very small change, but disks fill up and big files crash or never arrive.
- **Cut big files into pieces inside history:** saves space when a file is partly edited, but history
  still grows forever and it is much more complex. Video barely shares pieces between versions.
- **Keep a second copy of every large file for old versions:** safer, but doubles disk use.

**Question for you:** should a phone download large files by itself? Automatic is simple but can fill a
phone. On tap is kinder but needs a new button. My lean: on tap on phones, automatic on computers.

**Size: L**, in order: (1) the history note and its safety rules (two notes must never be blended like
text; a file still downloading must never count as deleted), (2) fetching one file by fingerprint,
resume and check, (3) room checks and first-time project copy, (4) tests for every bullet above.
"Send in several steps" (for many medium files at once) is separate and still needed.
