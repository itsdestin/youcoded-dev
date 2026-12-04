# Mesh: what Destin has already decided (working inventory)

Built 2026-12-04 from `design.md` (sections 0, 1, 2, 6.5, 10, 13), all 17 deck specs and answers files, `round-15-choices.md`, `README.md` (his chat quotes), and the UI rules. Read-only research; nothing else was edited. Notes in section 1 are copied by script from the answers files (verbatim, typos his). Where the design text and a later answer disagree, it is flagged "CONFLICT".

**Fact that shapes everything below: all 17 decks were words-only (every step has `words: true`; the `preview/` folders are contact sheets of word decks). He has NEVER been shown a drawn screen, mockup or screenshot of any Mesh surface.** So no layout, no path between screens, no look has been approved. Only behaviour and example wording have.

---

## 1. Every free-text note, in order

Format: deck, question id, his answer type, his words, then what he meant. "wrote" = typed answer box. Steps answered with no note are omitted. Chat messages outside decks are in 1c.

### 1a. The notes (97)

**D1 Q-1** (picks)
> idk why you keep insisting "the phone has none of your project files". the phone app should be near full-parity with the desktop applications? like the assistant should fundamentally have all of the same files, tools, etc.
- Means: Phone must have the same files and tools as the desktop; stop saying it lacks project files.

**D1 Q-2** (other)
> why are you talking about this in terms of my specific devices? i feel like you've deeply under-researched and don't understand what we're actually building here. this is not about me or my devices. this is an app intended for a much broader audience of people with a much broader range/combination of devices, and it needs to work for everyone.
- Means: Design for every user and any device mix, not his devices.

**D1 Q-3** (other)
> i'm not sure. i think we should at least explore what it might look like to somehow keep ALL context from a chat (including files, programs, history, etc) when moving across devices. i want to understand all mechanisms for this. maybe each session could get its own little container/environment that can be synced or compacted and re-used somehow? we also need to think through how conversations across devices interact with synced project files and such
- Means: Wants to explore keeping ALL context across devices (even a per-chat container); how chats interact with synced project files.

**D1 Q-4** (other)
> i'm confused. it seems like you're overcomplicating this conceptually. i should barely even be able to tell if the conversation is running on this device or another. we could probably add a status bar chip tied to each conversation that names its host device, but i see no reason for the chat to look or behave any differently. it should feel like i'm typing into a normal session running on this device, but continue running on the original host device unless that device goes offline or i explicitly request a switch.
- Means: Too complicated: the chat should look/behave the same on any device; only a status-bar chip names the host; stays on host unless offline or he switches it.

**D1 Q-5** (pick, pick stays-until-quiet)
>  hink a conversation should always stay on its current host device until 1) the host device disappears or goes offline, or 2) the user clicks the status bar chip and changes the host device to another known/online device manually. this should reduce unecessary switches and lost ki
- Means: Host changes only if it goes offline or he taps the chip (note is cut off at both ends in the file).

**D1 Q-6** (other)
> this shouldn't really ever be possible. a user should be given the option to fork/duplicate chats, as exists in claude code and other harnesses, but our system should really eliminate the case where a user somehow accidentally ends up with two different copies of the same conversation with different messages. in the very very very rare cases where we cant prevent/eliminate this, then we shuold do everything possible to reconcile without the user needing to get involved
- Means: Accidental duplicate chats must be impossible; deliberate fork only; rare leftovers reconcile automatically.

**D1 Q-7** (pick, pick warn-and-type)
> this is fine, but again: we need to make reconciliation super simple from a ux perspective. forked/split conversations should probably be grouped coherently in some way in the resume browser, and trying to restart the original/pre-fork version should offer a warning of some sort that it was forked and continued as a different session with an option to like delete/archive the original and resume from the fork or something.
- Means: Reconciliation must be simple; group forks in the resume browser; warn on resuming the original and offer delete/archive.

**D1 Q-8** (pick, pick continue-button)
> this shouldn't create a duplicate though, and reconciliation should be basically fully automatic for this case if we choose to change the host device. but i think, depending on our final implementation, this will need to more clearly explain the tradeoffs of waiting for the original devices vs continuing on current device ("This session was hosted on "XX". That device has since gone offline. You may continue here, but note that the session will not have (commands, files, etc). If this session requires hardware or files that exist only on the other device, it may be best to wait for that device to come back online." or something like that.
- Means: No duplicate on host change; wants a notice naming what the new device lacks and when it may be best to wait (his draft wording).

**D1 Q-9** (pick, pick drop-it)
> probably makes reconciliation easier too if we just drop the incomplete/unsynced reply.
- Means: Drop the unfinished reply; makes reconciliation easier.

**D1 Q-10** (yes)
> need to think through how this would actually work on various platforms, and also ensure we dont introduce any accidental unintended behaviours like a permanent keep-awake.
- Means: Wants it thought through per platform; no permanent keep-awake.

**D1 Q-11** (other)
> again i feel like you under-researched here. the phone should be at full parity with the desktop. i dont understand why you would suggest anything otherwise.
- Means: Phone must be at full parity; do not suggest otherwise.

**D1 Q-13** (pick, pick list-then-open)
> should work exactly the same as pc.
- Means: Phone should work exactly like the PC.

**D1 Q-15** (other)
> feel like i already answered this, but we should only switch hosts when directly approved by the user and only try to offer proactively when the originating device is no longer reachable. we shouldn't freely switch
- Means: Already answered: switch hosts only when he approves; offer only when the original is unreachable.

**D1 Q-16** (other)
> i think we should figure out the actual design first before you start trying to think about phasing. i certainly don't want to waste time fixing/changing the current system if we're just going to toss those same changes in a week with a more robust rebuild
- Means: Design first, phasing later; do not spend time fixing the current system.

**D1 Q-18** (wrote)
> i think we've covered most goals/constraints pretty well, but lmk if you have any follow ups
- Means: Nothing to add.

**D2 Q-1** (other)
> i want to understand what this would look like built on tailscale vs a hosted server in more detail. i think the dream would be for this to be able to function entirely without a central server or host service, as users might want to fork the app or build their own, and full self-hosting is more in the spirit of opensource, but i want to understand costs/benefits/tradeoffs etc better.
- Means: Wants Tailscale vs hosted server explained; dream is no central server, self-hostable, open-source spirit.

**D2 Q-3** (other)
> i would need to better understand real costs under various proposals, who we'd be paying, how we might charge or collect from users directly, etc. if we go through tailscale i'd imagine this becomes a non-issue?
- Means: Needs real costs, who we pay, how users could be charged; assumes Tailscale makes cost a non-issue.

**D2 Q-5** (other)
> i think i'd need to understand the pros/cons of each of these a bit better, along with how they might actually impact real session in real use and any storage/performance/latency/etc costs
- Means: Cannot judge: needs pros/cons and real-use, storage, speed costs of each extra.

**D2 Q-8** (pick, pick everything)
> i think we also need to figure out a mechanism to resume conversations on a device even if that device doesn't have the correct project folder. that currently just lreaves a chat unresumable on the other device, but i think we should have a way around this as there may be some circumstances where i just need the context/feedback of a chat and dont entirely care if the folder is on this device.
- Means: Needs a way to resume a chat on a device without its project folder (just for the context).

**D2 Q-9** (other)
> we'll need to think this through a bit further
- Means: Needs more thinking.

**D2 Q-10** (other)
> why would it take far longer? that doesn't entirely make sense to me. if we're actively uploading/syncing new messages as they come in, there should never be more than 1-2 new messages to sync? right? that can't be more than a few kilobytes of data, which should sync easily in 2-5s?
- Means: Challenges the premise: line-by-line sync means only 1-2 small messages to send at sleep.

**D2 Q-11** (pick, pick fetch-then-switch)
> but we should have an additional confirmation menu/popup explaining what's missing, why it's needed, and estimated storage needed/used for the project.
- Means: Wants a confirmation popup: what is missing, why, storage needed.

**D2 Q-12** (other)
> both should be treated as equals IFF forked manually/intentionally. for sessions that are forked/split for other reasons like network issues/transfer between devices, it should warn with the archive offer on the old version
- Means: Deliberate forks are equals; accidental splits warn and offer to archive the old one.

**D4 Q-2** (other)
> i think we should build to offer either a or c. i think many youcoded users will either already be somewhat technical, or will quickly be encourage by youcoded itself to become more technical. as such, they may have or buy things like a rasperry pi or have an always-on mac mini or something that could host, in which case they should be allowed to pursue that option. if users cont have a device or just prefer, they can use youcoded relay? want to further understand what the architecture/cost/speed/etc would look like for each before we determine which to invest in first.
- Means: Build both the own-always-on-device and the relay; wants cost/speed/architecture of each before choosing first.

**D4 Q-3** (other)
> i think this should be a later follow up. it seems this work would likely remove github from its involvement in sync quite a bit. i think we should ensure the new sync is end-to-end encrypted, but encrypting github/google/icloud backups and chats should be a follow up for after the new system is constructed. i think a user should separately be able to decide both 1) whether chats are backed up to cloud at all, or just stored on their own devices, and 2) whether backed up chats are encrypted with a passphrase. again, this can be follow-up card. may also offer to encrypt personal sync files or others. also interested in the encrypted grok bot vault concept though that may just be tangential.
- Means: Cloud backup encryption is a later follow-up card; sync itself must be end-to-end encrypted; backup on/off and passphrase are two separate user choices.

**D4 Q-6** (pick, pick finish-then-quit)
> it should show the normal close window/end sessions menu, allow me to set flags/mark complete/etc. if i mark a session complete when closing host device, that session should close on all other network devices as well. if i *dont* mark the session complete, then it should still quit at once IF the latest full reply is saved. it should not wait for additional replies to complete, but we need to be sure all replies up until the close are present on the other devices,\. but the session should remain in the session list on all other network devices with a notice that the host device disconnected and an offer to host the session on current device instead. make sense? partial reply on close could be dropped or something, resumed from the new host,
- Means: His full close-the-host rules: normal close menu, mark complete closes everywhere, else quit at once if latest full reply is saved, chat stays listed elsewhere with offer to host it, drop partial reply.

**D4 Q-7** (other)
> i think i'd want to see all of the specific warning states/causes/messages 
- Means: Wants to see every warning state and its wording.

**D4 Q-8** (other)
> i feel like there's a smarter way to do this. this seems a bit odd to me? and potentially prone to error?
- Means: The hop counter seems odd and error-prone; wants a smarter way.

**D4 Q-10** (other)
> i feel like we need to think through this further. what are the real risks of this approach? is there a simpler or more unified/robust system we could build? anything we're missing or underthinking?
- Means: Wants real risks and a simpler, unified, more robust approach; asks what is being missed.

**D4 Q-11** (pick, pick talk-only)
> just to be clear tho, this should basically be attached at the end of the transcript or injected before the first response on a new device. we shouldn't like cut/edit prior device details if that makes sense
- Means: Talk-only note goes at the END of the transcript; never edit earlier lines.

**D4 Q-12** (other)
> this doesn't make sense to me. typically it will be the same user who has the same accounts, and we should default to using the exact existing model/provider/project/etc settings of a chat. we shouldn't continue with a different model unless the login is genuinely missing on this device, in which case we need to either 1) block until the user signs in for claude code (claude code and native sessions aren't currently interchangeable) or 2) offer model selector before the user actually resumes the session on the current device
- Means: Never switch model/provider unless the sign-in is truly missing; then block for sign-in (Claude Code) or offer model picker.

**D4 Q-13** (other)
> kinda confused about what hte issue is here and what you're proposing, but i feel like our current in-app notifications are fine for now. we may already have a card or something to build a more robust notification system, but either way we should record more comprehensive, cross-device alerts and user-customizable notifications for automations and such as a single unified card
- Means: Current in-app notifications are fine; record cross-device and customizable alerts as one card.

**D4 Q-14** (pick, pick same-as-phone)
> we'll just need to ensure all gaps are properly/centrally recorded, and also that all surfaces show user-friendly explanations/errors like "x is not currently supported from a remote client."
- Means: Record every gap centrally; every surface says "x is not currently supported from a remote client."

**D5 S-2** (yes)
> yeah, sign in missing or project folder missing should be a stop to ask
- Means: Sign-in missing or project folder missing should be a stop-and-ask.

**D5 Q-1** (pick, pick relay-first)
> i want to understand potential costs and such first though. we're currently on free cloudflare i think
- Means: Wants costs understood first (thinks we are on free Cloudflare).

**D5 Q-2** (other)
> 30 days with "every device has them" as the requirement would likely quickly result in us storing a LOT of chats, which i'm not super comfortable with. i'd think something more like 24h from when the conversation was last active? how might other platforms/applications/services handle this?
- Means: 30 days is too much storage; suggests ~24h after last activity; asks how others do it.

**D5 Q-3** (other)
> uhhh you may have taken this further than i had imagined intially, but i might be open to it? you should review this for fragility/errors/unintended consequences tho
- Means: Open to the takeover being a line in the chat but wants fragility reviewed.

**D5 Q-5** (pick, pick quit-and-tell)
> should simplify. offline - some chats may not have synced.
- Means: Simplify: wording "offline - some chats may not have synced."

**D5 N-4** (other)
> this one is quite confusing and the circumstance causing it unclear?
- Means: Confusing: unclear when this happens.

**D5 N-5** (yes)
> this should probably be built/framed as "enable sync for this project and fetch the folder first". and just enable continuous sync for the project
- Means: Frame as "enable sync for this project and fetch the folder first"; turn on continuous sync for it.

**D5 N-6** (other)
> still a bit confusing about what this is, how it actually resolves, and what it means for the user
- Means: Confusing: what it is, how it resolves, what it means.

**D5 N-10** (yes)
> card to eventually improve the mangement/resolution view for forked conversation versions
- Means: File a card to later improve management/resolution of forked versions.

**D6 Q-1** (other)
> idek what option A means or how that would work? the primary issue with helpers is that active sessions may rely on them and their transcripts to copmlete work, so syncing a conversation without its help transcripts would directly lead to significant lost work/effort.
- Means: Does not understand option A; helpers and their transcripts must travel or work is lost.

**D6 Q-2** (other)
> i think we're underthinkging/undersonsidering this. with option a, what would that actually look like for a typical session? how would we determine what consistutes a syncable plan vs any other normal document? i'm fine to drop images and such. just want to understand what a session/chat actually needs to continue working on a range of project types across devices
- Means: Not enough thought: wants to see what a typical session needs; OK dropping images.

**D7 Q-6** (other)
> i think i'm a bit confused as to where this begins to overlap or replace our existing remote access system? and the pros/cons of alternative options for how this superhost thing would work? i think the premise of the super-host offering is that it should allow self hosting and also reduce load/strain on our servers/relay when possible.
- Means: Confused where this overlaps/replaces existing remote access; wants alternatives; super-host should allow self-hosting and cut load on our servers.

**D7 Q-7** (other)
> i'm extremely confused
- Means: Extremely confused.

**D7 Q-8** (pick, pick decide-later)
> i think i'd definitely be leaning toward option a, with some support from donations, but idk. i think for the time being it's just going to be free for everyone at our current fixed limits, and we may reopen the cost/payment conversation after i begin actually encountering issues
- Means: Leans to option A with some donations; for now free for everyone at fixed limits; reopen later.

**D8 Q-1** (pick, pick recent-complete)
> you keep saying "folder". what folder? what are you talking about? i need more context
- Means: Asks what "folder" means; needs context.

**D9 Q-4** (pick, pick brief-wait)
> kinda confused about this flow still. how would another device learn if it may not have newer files from the host? and how would we reconcile
- Means: Confused: how would another device learn it may lack newer files, and how reconcile.

**D9 Q-5** (pick, pick backup-first)
> i think our final design should include at least a general outline for the future plan for cloud data backup. what do we currently offer as far as google/icloud go, how does that differ from the existing github/sync implementation, the new implementation we're building, and how should we consolidate/reorganize cloud backups after the relay/mesh system is built?
- Means: Wants the design to include an outline of the future cloud backup plan (what Drive/iCloud do today vs GitHub vs new).

**D9 S-2** (yes)
> we need to ensure users have a mechanism to set up and recover from their own cloud backup tho (drive/icloud/github)
- Means: Users need a way to set up and recover from their own cloud backup.

**D9 S-3** (yes)
> can you explain the benefit of keeping the 48h limit in place when hte 1gb limit exists? could it make more sense to do 30d 1gb? would it cost us the same roughly?
- Means: Asks why keep a 48h limit when a 1 GB limit exists; maybe 30 days at the same cost.

**D10 Q-2** (pick, pick send-note)
> why is there a 15s dleay on the file changes?
- Means: Asks why files wait 15 seconds.

**D10 Q-4** (pick, pick all-with-switches)
> switches for individual/specific projects. also may want to think this through a bit more thoroughly and how to optimize/compress storage or deal with long-term chat accrual or improve backup/restoration flows. but this is somewhat tangential
- Means: Wants per-project switches; think about compression, long-term growth, restore (tangential).

**D10 Q-5** (pick, pick unlocked-first)
> just with honest warnings and confirmation when a user utilizes unencrypted backups
- Means: Unlocked default is fine with honest warnings and confirmation.

**D10 Q-6** (other)
> probably depends on the service? i'd imagine there was a reason we decided on once a day initially, so i wouldnt want to change this without consideration. it should be as frequent as plausible without financial/performance/other costs
- Means: Depends on the service; as frequent as plausible without cost; do not change daily without thought.

**D10 S-1** (yes)
> i am realizing we are also going to need to think through what we offer to users who try to pair two existing devices with their own unique histories/projects/etc. probably need to offer confirmations and prefernces and such,as we'd need to figure out if the user wants to cancel, merge all data from both devices in a 2-way sync, delete some data, etc
- Means: Realizes pairing two devices with their own histories needs confirmations/choices (cancel, merge, delete).

**D10 S-3** (other)
> we should probably be a bit more creative in designing ways to get backups to work more consistently across all devices, and also investigate/explore backups hosted by youcoded at some point in the future
- Means: Be more creative making backups work on every device; explore YouCoded-hosted backups later.

**D11 Q-1** (pick, pick combine-or-cancel)
> need to be weary of potential data loss or duplication
- Means: Beware data loss or duplication.

**D11 Q-5** (picks)
> some of these may already exist or have related items. please group related features together on cards if it makes most sense to build things at the same time
- Means: Group related items on shared cards.

**D12 Q-1** (pick, pick thirty)
> with exception of full 1gb relay storage obviously
- Means: Except when the relay is at its 1 GB limit.

**D12 Q-5** (pick, pick silent)
> shouldn't git resolve any encountered duplication or nah? how will users notice duplicate file versions?
- Means: Asks if git will resolve duplicates and how users notice duplicate versions.

**D12 Q-6** (pick, pick each)
> this is confusing. why would this be tedious? it should be any more difficult than resuming a normal conversation?
- Means: Confused: bringing phone-continued chats back should be no harder than resuming a normal chat.

**D12 Q-7** (other)
> what? this is confusing? it seems like this should be different dependent on whether you're a 1-device no-sync user or a user who does have multiple devices? and what marks are you talking about?
- Means: Confused: should differ for 1-device vs multi-device users; what marks?

**D12 Q-8** (pick, pick all)
> we shuold probably add a card for eventual configurability 
- Means: Add a card for eventual configurability.

**D12 S-6** (other)
> this seems a bit janky. i think we need to think through the really data/logic flow a bit more here. would my "only device" even have a sync setting like recent if i'm not using sync on other devices" does it matter if older data exists on a specific device after the first sync or two? wouldnt we just be sending minor updates/additions?
- Means: Janky: asks whether a single device even has a "recent" setting; sync is just small updates.

**D13 Q-1** (pick, pick at-update)
> it should switch to github 1-way backup. whether a second device is paired has no bearing on the fact that we should stop offering github 2-way sync
- Means: GitHub becomes one-way backup for everyone; whether a second device is paired is irrelevant.

**D13 Q-2** (other)
> this is confusing as fuck brother. why are you making this so complicated. i feel like the prior discussions and deck answers we've gone through should be more than sufficient for this to be clear. ALL USERS will move to 1-way backup that doesnt give a damn whether you utilize github, icloud, or google drive. all cross-device live syncing happens through the new system. the framing of this question make literally no sense. what are you asking.
- Means: Angry: question makes no sense; ALL users move to one-way backup (any service); live sync only through the new system.

**D13 S-3** (other)
> what? 
- Means: Did not understand the statement.

**D13 Q-6** (pick, pick at-launch)
> but we will need to conduct extensive reviews/audits of our own. based on external best-practices
- Means: OK from launch, but needs extensive audits against external best practice.

**D14 U-7** (yes)
> does "straight over the same wifi" mean we're basically getting tailscale-backed live syncing for free as an alternative option?
- Means: Asks if same-wifi direct means free Tailscale-style syncing (answered in chat: no).

**D14 U-11** (yes)
> we should also ensure our explanations of hte sync system in whichever settings menus and (i) popups and such we build adequeately explain risks
- Means: Every settings menu and (i) popup must explain the risks adequately.

**D14 U-15** (other)
> kinda confused about the risks/benefits here? dont have enough context to understand this decision.
- Means: Confused about risks/benefits; not enough context.

**D14 U-17** (yes)
> check it against standards and also do basic whitehat styling pen-testing on the system. is there any way to intercept user messages? inject malicious assistant instructions into a reply? other ways a bad actor could utilize our system to do harm or steal information?
- Means: Also basic white-hat pen-testing: can messages be intercepted, instructions injected, data stolen?

**D14 Q-2** (other)
> kinda confused about what the point even is of the password thing on some devices with option a?
- Means: Confused what the password option is for.

**D14 Q-6** (other)
> i think it may be better to use my desktop for these kinds of tests, because we cna use wkae over lan and ssh to manage these tests while you stay awake
- Means: Use his desktop (wake over LAN + ssh) for sleep tests.

**D14 Q-7** (wrote)
> we can do this z13 on cachyos, my desktop on linux, and my phone in theory
- Means: Devices: Z13 on CachyOS, his Linux desktop, phone in theory.

**D15 P-1** (pick, pick letters-digits)
> want to better understand this from a security perspective. like how difficult it would actually be to brute force your way into pariing with someones devices under this method
- Means: Wants to understand brute-force difficulty.

**D15 P-4** (other)
> option a is far too confusing and verbose. i think we should try to hit much closer to b, with a handful of honest (but much more clear/concise) caveats. end-to-end encrpytion is still end-to-end, even if "another user could steal your device and read your data" 
- Means: Option A is far too verbose/confusing; wants B with a few short honest caveats; E2E is still E2E.

**D15 P-9** (pick, pick skip)
> you're super overcomplicating this. from a ux/ui perspective, this would be fucking miserable
- Means: Overcomplicated; would be miserable UX.

**D15 P-10** (other)
> confusing as fuck. what? this seems overcomplicated
- Means: Confusing and overcomplicated.

**D15 C-3** (other)
> what? how does this make any sense? why would just opening/closing cause it to fork? that seems like a serious bug if so
- Means: Opening/closing must never cause a fork; would be a serious bug.

**D15 C-5** (pick, pick all-of-it)
> EITHER a keep-everything device OR a cloud backup
- Means: Either a keep-everything device OR a cloud backup may confirm.

**D15 C-8** (other)
> what? this seems like a serious issue. why would stuff typed into terminal be any different from messages typed and sent in the chat window?
- Means: Terminal input should not differ from chat-window input (question was mis-put).

**D15 C-9** (pick, pick check-then-allow)
> kinda confused about this. when would a user actually encounter this? is there a better/more "correct" way to do this?
- Means: Confused: when would a user meet this; is there a more correct way?

**D15 C-11** (other)
> it seems like these are issues your trying to work around instead of building the correct version that elminates the issues/prevents these kinds of clashes from happening in the first place
- Means: Stop working around clashes; build it so they cannot happen.

**D15 C-13** (other)
> what?
- Means: Did not understand.

**D15 C-16** (other)
> this seems confusing. it feels like we're really overengineering for a bunch of error cases that could be either prevented or handled much more simply.
- Means: Overengineering error cases; prevent or handle simply.

**D15 F-1** (other)
> what?
- Means: Did not understand.

**D15 F-2** (other)
> confused. what does this actually mean for real users from a ux perspective
- Means: Confused: what it means for real users.

**D15 R-1** (other)
> not going to pay just yet, but i likely will likely start paying before we finalize/merge/launch this branch/feature. want to better understand costs and such first
- Means: Not paying yet; likely before launch; wants costs explained.

**D15 R-2** (other)
> why would 1-device users have literally any relay storage or utilization? if they don't have a second device, then there is nothing to sync to. this would just be wasted cost/effort. users with only a single device should not cost anything or use our worker until they've connected a second device, right?
- Means: One-device users must cost nothing and use no relay until a second device is connected.

**D15 R-3** (other)
> i don't think we should be communicating most of this to users. the only time they should get a notice/warning is when it is actually directly impacting a chat that a user is trying to resume but is no longer avialable and needs device catchup, i'd think. there's nothing for a user to do with the warnings so they'd just be confusing
- Means: No relay-full warnings; only notify when it blocks a chat he is resuming.

**D16 C-1** (other)
> this is extremely confusing and seems to lose a lot of guidance/decisions/etc provided in earlier rounds. also lacking a ton of context. i thought the entire prermise of the current design was already basically 1 device controls a chat at a time. i really dont understand the difference of what you're proposing
- Means: Confusing; loses earlier decisions; one device controls a chat was already the design.

**D16 C-2** (skip)
> i'm not going to bother finishing reviewing this deck. i feel like you're missing far too much context for me to review, and you also need to evaluate all of my earlier messages and responses because i feel like some of these have already been answered at least in some capacity
- Means: Stops reviewing: too little context; earlier answers already cover some of this.

**D17 R-4** (other)
> this sounds like we're overcomplicating/overengineering. why is this system so complex? idek what you're asking.
- Means: Overcomplicated/overengineered; does not know what is being asked.

**D17 R-5** (other)
> brother what? it feels like you've drifted quite a bit from our original design and my specific requests/requirements from our review deck. this is extremely overcomplicated.  far too much for me or a user to think through for a simple restoration from backup
- Means: Drifted from original design and requests; far too much for a simple restore from backup.

### 1b. Patterns in his notes

Wants more of:
- Simplicity and sameness: a chat on another device should look and act like a normal local chat; only a status-bar chip names the host (D1 Q-4, D2 S-2, D14 U-2).
- Phone at full parity with the computer (D1 Q-1, Q-11, Q-13; D2 Q-7).
- He decides every host change: tap the chip, or Continue here when the host is offline. Never automatic (D1 Q-5, Q-15; D2 S-3; D14 U-3).
- Prevention over cleanup. "Eliminate" accidental forks; "build the correct version that eliminates the issues" (D1 Q-6; D15 C-11, C-16).
- Drop the unfinished reply; keep everything finished (D1 Q-9; D14 U-9).
- Honest, short warnings that say what is missing and when it may be best to wait (D1 Q-8; D4 Q-7, Q-12; D5 Q-5).
- Plain explanations of costs, risks and benefits before he decides (D2 Q-3, Q-5; D4 Q-2; D5 Q-1; D9 S-3; D14 U-15; D15 P-1, R-1).
- Reuse what exists: git history for files (chat 11-11), existing remote/notification systems, existing machine id.
- Risk explained in every settings menu and (i) popup (D14 U-11); real security testing (D14 U-17; D13 Q-6).
- Backup is a separate, later feature with its own choices; one-way for everyone at the switch (D4 Q-3; D13 Q-1, Q-2).
- Free for users now; no cost or relay use for one-device users (D7 Q-8; D15 R-2).
- Cards for follow-ups (D4, D5, D11, D12) and grouped cards.

Rejects:
- Overcomplication, in his words: "overcomplicating", "overengineering", "janky", "confusing as fuck", "what?" (D1 Q-4; D13 Q-2, S-3; D15 P-9, P-10, C-3, C-11, C-13, C-16, F-1; D16 C-1; D17 R-4, R-5).
- Questions about rare error cases; questions that re-ask something already answered (D1 Q-15; D16 C-2; D13 Q-2).
- Questions framed on his own devices (D1 Q-2) or with jargon ("folder", "marks", "option A", "segments").
- Notices a user cannot act on (D15 R-3).
- A second concept or button for an edge case (D15 P-9; D17 R-4, R-5).
- Staged or phased rollout (chat 11-13: "should not be staged or phased"; 5-10 users).
- Anything not explicitly approved by him; drifting from his stated design (D16 C-1; D17 R-5; chat 11-07, 11-09).
- Two sync systems running side by side (chat 11-12).
- Syncing a key anywhere (chat 11-08).

### 1c. His chat messages outside decks (from README; the originals are not in the folder)

- 2026-11-07/09: "everything should require my direct vocabulary"; "don't change anything i havent explicitly approved".
- 2026-11-08: "syncing the key to github is a terrible idea ... syncing a key is just bad bad bad"; neither relay nor Tailscale "sound or feel like the true 'mesh' i've been envisioning".
- 2026-11-10: takeover divider "yes the takeover should be a divider and a message/notification readable by the model, that's what i was asking for originally"; merged N-4/N-6 notice "ok"; relay "we can definitely just leave the live-sync relay to like 48h then" (later changed to 30 days by D10 Q-1); "fine to keep the 1gb cap"; wants no replies on doc comments (answers go in chat or a deck).
- 2026-11-11: outside access "this is generally fine? though, when we get to it, i will want to better understand the different methods like tailscale vs tunnels"; same-wifi direct "okay that's fine"; "fine to stop github sync and swap"; on file history "i thought basically everything was backed by git?... seems like we're potentially overengineering" then "okay, that sounds good".
- 2026-11-12: "okay we can wait on github. we should finish everything else in the mesh build first, then follow-up with the backup rebuild"; "we should switch github syncing off at the same time the mesh is deployed. we can continue backing up to github, but we absolutely should NOT allow both systems to continue trying to sync simultaneously"; sync keeps full chats with images, long-term backups drop images and duplicates.
- 2026-11-13: on joining sets "i'm kinda confused about why this is complicated/different? i feel like we're overthinking"; reinstalls "smartest/simplest way possible... we already identify unique devices with a device id"; release "should not be staged or phased... only like 5-10 users".
- 2026-11-14: pairing two sets of devices is not harder than one device ("this sounds worse"), so the join merges sets; reinstalls by machine id "ok"; one unstaged release "ok".
- 2026-11-14: two comments on `design.md`: confused about catch-up when 48h has expired; "why is a relay needed? what would it take to allow any and every user to fully self-host".

---

## 2. Screen by screen: decided vs undecided

Standing facts for every screen: (1) Section 2 of `design.md` is his; wording in quotes there is "approved example wording; final wording is confirmed when each screen is reviewed". (2) No drawn designs were ever shown (see top). (3) His rule for every screen: settings menus and (i) popups must explain risks (D14 U-11). (4) UI rules a new screen must follow (design guide, `docs/active/design/2026-10-13-ui-design-guide.md`): pick the job, open 2-3 existing surfaces doing the same job and name them; build from the shared pieces only (`Callout`, `SettingRow`+`Toggle`, `Pill`, `Dialog`, `FoldRow`, `Checkbox`, `ConsentRow`, `ErrorState`, `Menu`, `AnchorTip`, `StatusStrip`); one filled button per view, actions on the right; no colour in text; sentence case; short copy; check light, dark, wallpaper theme and 390px width; a notice about one thing sits inside that thing; sync status words are the fixed set Synced / Sync problem / Sync stopped / Sync off / Not synced / Folder missing; every error box has something to press; show pictures of the real screen. Feature-flow: words-only questions first, then pictures, review deck, walkthrough before and after; layout, path between screens and how parts interact are his to pick on 2-4 drawn designs per screen (CLAUDE.md).

### Phase 1: Devices screen, pairing, removing, the 30-day offer

DECIDED (quote section 2.4 unless noted):
- "A device joins only by pairing with a device already in the set. No account is needed." (D14 U-5 yes)
- "Pairing: scan a QR code, or type a short code when there is no camera. The code expires after a few minutes. The device already in the set shows the new device's name and asks 'Add this device?' before anything is shared." (D12 Q-10 qr)
- Code format (D15): letters and digits, 6 secret characters (P-1; he wants brute-force odds explained: UNCLEAR if ever answered), 19 characters total (P-14 long-19), both screens show a matching number to confirm (P-2 matching-number), both sides confirm when joining two sets (P-12 both-confirm).
- "Any device may add or remove another, after passing its own unlock (fingerprint, PIN or password). Other devices show 'Laptop was added by Phone'." (D12 Q-9 unlock; D13 Q-5 unlock-notice)
- No OS unlock available: ask inside YouCoded and warn the other devices (D15 P-5 ask-and-warn). Linux with no secret store: refuse and explain (D15 P-3 refuse).
- Pairing with data on both: show counts ("This device: 212 chats, 4 projects. Desktop: 630 chats, 9 projects"), "combine everything, or cancel. Pairing never deletes anything." (D11 Q-1; his note: beware data loss or duplication)
- Same-name project: "Is this the same project?" one at a time; same = combined and differing file keeps both; different/unsure = both kept, one renamed "Website (from Laptop)". (D11 Q-2 ask; this is Phase 4's question too)
- Pairing a device already in a set joins the two sets; the screen names every device that will end up together. (chat 11-14)
- Device id = key-made number (D15 P-11); reinstall with same machine id replaces its entry without a question (chat 11-13/14).
- Removing: "locks it out of everything new and frees the chats it was hosting. It keeps what it already holds and can be paired again. Anything it wrote and had not sent is lost unless it is paired again." (D4 Q-9; D13 S-4; D15 P-13 as-designed, no warning)
- "A device not seen for 30 days triggers a one-time offer on the others to remove it. Nothing is removed without a yes." (D7 Q-4 yes)
- Relay "is on from the first pairing, with a line saying so and a switch to turn it off." (D13 Q-3)
- Relay deletes a set's data after 90 days of no device connecting (D13 Q-4).
- A one-device user has no storage setting and uses no relay or cost until a second device exists (D13 S-2; D15 R-2).
- Device cap and its message (16; "You have reached the most devices a set can hold. Remove one first."), a never-finished device staying listed as pending with a Remove button: NOT answered by him. README says they are engineering defaults to be "shown at UI review". Unsure: treat as a proposal, show him in the screen deck.
- Quoted wording on this screen so far: "Add this device?", "Laptop was added by Phone", the counts line. No other wording approved.

UNDECIDED: layout of the Devices screen; where it lives in Settings; QR scanner and typed-code screens; what a device row shows (name, platform, last seen, who added it); the remove confirmation and what it says; the 30-day offer's look and placement; what happens to devices the removed one added (see section 5, pending); the unlock prompts' wording; relay on/off line wording; privacy wording (D15 P-4 direction given, D16 W-1 never answered).

### Phase 2: chat list on a second device (reading only), storage and relay settings

DECIDED:
- "One list of chats on every device. Every project is listed on every device." (2.1)
- Storage: "One setting per device: keep everything, or keep recent chats and fetch the rest on opening. Computers and a super-host start on 'keep everything', phones on 'recent'. Every chat is listed either way." One-device users never see it; it appears once a second device is paired. "Recent" = used in the last 30 days. (D9 Q-1; D12 Q-1; D13 S-2)
- An old chat on "recent" cannot be read offline until opened once; "Stored on Desktop" is a row state (6.5; 2.7 table "Chat's body is on no device that is on": "This chat is stored on Desktop, which is offline. It will open when Desktop is on.").
- Phone-hosted chats are never cleared by "recent" (D13 S-9). Clearing needs a keep-everything device OR a cloud backup to hold the chat (D15 C-5, his change).
- Row contents per 6.5 are engineering (title, project, last used, model, host name, chip when set has more than one device, "Behind by N", "Waiting", version grouping, "Stored on Desktop"). Which of these a user sees, and how: NOT decided.
- Relay: on with a line and a switch (D13 Q-3). 30 days or all-devices-have-it, 1 GB per set (D10 Q-1; D12 S-1). Relay full: the 2.5 example "Relay full. 3 older chats are kept only on Desktop until Phone and Desktop are on together." CONFLICT: D15 R-3 note says relay-full warnings should not be shown; the only notice is on a chat he tries to resume that is not available yet. README says R-3 ADOPTED but `design.md` 2.5 and 5.6 still carry the old wording. Treat the old line as withdrawn; ask only if the lead needs it.
- "Waiting" label on a chat, used when quit warning is not shown on every quit (2.6).
- "Check sync" is in 7.1 as a planned control; not seen by him.

UNDECIDED: everything visual: chat row layout and where the chip/host name/"waiting"/"offline" show; the storage setting's place and wording (e.g. toggle vs tabs; guide says 2-4 short choices = `SegmentedTabs`); relay settings card and its explainer (i); how a not-yet-downloaded chat looks and opens; whether "Recently deleted" is a list in the chat list or a settings page.

### Phase 3: watching and typing, host chip, permission from any device

DECIDED:
- "A chip in the status bar names the host." Other devices show the chat as the host does and you type into it as if it ran there. Looks and behaves the same otherwise (D1 Q-4; D14 U-2). Chip shows only when the set has more than one device (6.5).
- Native chats word by word; Claude Code chats a block at a time (D9 S-1).
- Tap chip: "Host this chat on this device instead of Desktop?" with one confirmation, no other warning when the host is on and this device has everything (D5 N-1). A running reply finishes first.
- Permission requests approvable from any device; show wherever the chat is open and vanish everywhere once answered (D12 Q-3). No per-chat "let other devices type" switch (D15 P-7 no-switch); "Always allow" from any device as designed (P-6); one tap, no extra step for risky approvals (P-8); no per-chat device-only mode (P-9 skip).
- A message sent as the host drops stays in the box: "Not sent. Desktop went offline", with Continue here. Never thrown away, never delivered late. (D12 Q-4)
- A watcher's limits: "X is not currently supported from a remote client." in one central list (D4 Q-14; D5 S-4). The paperclip on a watching computer uploads like the phone (D15 C-4).
- Start a chat on one device that runs on another, if that device is on; off or asleep devices greyed and marked "offline" (D4 Q-15; D12 S-3).
- A phone not in use shows offline to others (D13 S-6). Too-old device: "Update YouCoded on Phone to continue this chat."; an old device still shows blocks as saved but cannot type (D12 Q-12; D13 S-8).
- Phone hosts "a full host, equal to a computer"; missing features named in the notice until built (D1, D2 Q-7).
- Alerts/notifications across devices: not part of this (card 242; D5 S-6).

UNDECIDED: what the chip looks like (guide has a `StatusStrip` and `Chip`/`PillButton` pieces; menu vs button); where it sits on phone width; how a start-on-another-device picker looks; how the watching state, remote-limit messages and offline greying look; the permission card on a second device. Wording approved only where quoted above.

### Phase 4: project list with "sync on this device", the same-project question

DECIDED:
- "A project is listed everywhere and downloaded to a device when sync is turned on for it there, once, from the notice or the project list." If the only holder is off it cannot be fetched. (D9 Q-2; 2.8)
- Fetch confirmation popup showing what is missing, why, and storage needed (D2 Q-11; D3 S-6 provisional; D5 N-5 framing: "enable sync for this project and fetch the folder first", and then continuous sync).
- Files travel on the same system as chats; the existing hidden version history (`sync.git`) is the store; nothing new for browsing old versions (D5 Q-6; chat 11-11). Changes go out ~2 seconds after last edit (D11 Q-4). Host sends a "files changed" note (D10 Q-2).
- Two devices may host chats in one project with no notice (D12 Q-5; his question "how will users notice duplicate file versions?" was answered in chat, not recorded as a decision). Differing same-line edits keep both: "name (from Device, date)"; fixed rule for who keeps the name; edit beats delete; rename plus edit gives two files (D15 F-3 two-files; D13 S-10). No shared history: "These copies have diverged", not combined (D13 S-11).
- Secrets and skipped folders never leave; notice: "These stay on Desktop: .env, node_modules, …" (D12 S-5).
- Existing GitHub-synced projects are recognised as the same project without asking (2.9).
- Sync status words are the app's fixed set (design guide).

UNDECIDED: the project list's look, where "sync on this device" lives (row switch, button, notice), how the download progress shows (guide: `ProgressBar`, size stated), the same-project question's look (one at a time; how a "not sure" answer renders); F-1 settings files that can run commands: held for review or not (D15 F-1 "what?", D16 F-1 never answered); how a "(from Device, date)" file is surfaced to a non-technical user (he asked "how will users notice"). Whether the chat list's project rows show the Folder-missing pill: unsure.

### Phase 5: every notice row of 2.7, the divider, quitting, deleting

DECIDED:
- Notice appears when you open or type in the chat, not when the host drops (D13 S-5). Several apply = one box, plus his round-1 wait line (D9 S-6; 2.7 table last "Features this device lacks" row).
- Rows and their approved wording: the 14 in the section 2.7 table (quoted there). Round 5 verdicts: N-1, N-2, N-3, N-5, N-7, N-8, N-9, N-10 yes; N-4 and N-6 merged into "Desktop is offline and may have newer messages or files than this device. Continuing here could create a second version." (chat 11-10 "ok"); "This device is known to be behind" button "Continue from here as a new version" (D7 Q-2). Rows not individually approved as wording: "Files known to be behind", "Host was removed", "Chat's body is on no device that is on", "Older app version" (D12 Q-12 and D13 S-8 approve the idea).
- Sign-in missing: Claude Code chat waits for sign-in; native chat shows the model picker (D4 Q-12, D5 S-2). Project folder missing: stops to ask (D5 S-2, N-5).
- The divider: visible, like "Model switched to", readable by the assistant; example "Now hosted on Phone" (chat 11-10). Talk-only note added at the END (D4 Q-11; D5 S-3). Note when files can be used again (D12 S-4).
- Continue here with no connection still works with a warning (D5 Q-4). First tap wins; second shows "Phone just took over this chat" (D9 S-4). Chats continued on phone come back one at a time (D12 Q-6; he was confused, pick stands).
- Quitting: normal close menu with flags and mark complete; mark complete closes everywhere; quits at once if finished replies reached another device, relay or super-host; never waits for a running reply; unsent file changes sent first for a few seconds; otherwise "Offline - some chats may not have synced." Shown only for 2+ devices and only when something has not left; one-device users never see it. (D4 Q-6; D5 S-1, Q-5; D9 Q-3, Q-4; D13 S-1)
- Awake: computer stays awake per running reply, max 2 hours; no permanent keep-awake; phone awake per reply, plus an opt-in battery-limit exemption setting (D4 Q-5; D13 Q-7; D6 Q-3). Sleep: nothing special (D9 S-7).
- Deleting: everywhere, stops a running reply, 30 days in "Recently deleted" on each device (D12 Q-2; D13 S-7); deleting many at once waits 24 hours with Undo (D15 C-6); leave-labelled second version if one existed (D15 C-10). Deleting does not exist today.
- Versions: accidental duplicates prevented; the unavoidable one found on meeting is offered archive; deliberate forks equal; grouped in resume browser; better versions screen is card 243 (D1 Q-7; D2 Q-12; D5 N-10; D9 S-5). Recent (D17): see section 5.
- Error is not a finished reply (D15 C-2).

UNDECIDED: how any notice looks (guide: one `Callout` box, buttons inside at the right, no coloured title; several rows = one box); where the box sits (above the message box? in the chat?); the divider's look in the chat; the Recently deleted screen and Undo control; the close-menu line's placement; how "Two versions" and archive look in the resume browser; the Continue-in-a-new-chat and Start-over buttons' placement (wording quoted in section 5). Also NOT confirmed as approved wording: the first-line sentence for each row beyond those in the table.

### Phase 7: one-time message and prompts, settings menus and (i) popups

DECIDED:
- One release, not staged; a device switches when it updates, paired or not; GitHub two-way chat sync off there; uploads to GitHub continue as one-way backup for everyone (all services treated alike); one-time message "says what changed". (D14 U-13 yes; D13 Q-1; chat 11-12/13)
- GitHub's one-time restore keeps working through the gap (D12 Q-14). Day one: combine quietly where one copy is simply longer; list real differences once together (D12 Q-15).
- Privacy wording: direction only. "End-to-end encrypted" may be used from launch after audits and pen-testing; short and honest, closer to the shorter option with a handful of concise caveats (D13 Q-6; D14 U-17; D15 P-4). The drafted wording in D16 W-1 was never answered.
- What the keeper can see (counts, sizes, times) is confirmed (D14 U-16). A device that is lost = all chats without cloud backup gone (D9 S-2).
- Every settings menu and (i) popup must explain the risks (D14 U-11).
- Backup prompt: UNSETTLED/CONFUSED. D10 S-2 (one-device user asked to set up backup) was marked Open after review; D13 Q-2 he rejected the framing (all users go one-way, no special offer). Treat as: no special one-device prompt decided. README: "D10 S-2 is now Open". Do not re-ask the old framing.
- Unlocked backup confirmation warning text is approved as example (D11 S-2; 2.10): "This backup is not locked. Anyone who gets into your Google account can read your chats and files. Lock it with a passphrase instead?" Buttons "Lock it" and "Back up without a lock". (Backup screens are Phase 9, not here.)

UNDECIDED: the one-time message's text and layout; whether it is a dialog or a first-launch card; whether to include a backup prompt at all; every settings menu and (i) popup's text and layout; the "Check sync" and "N chats exist only on this device" screens (listed in 7.1, never shown).

### Phase 8: super-host setup

DECIDED:
- "A complete YouCoded with no window, on a device at home (a desktop left on, a Mac mini, a Raspberry Pi). It pairs like any device, holds every chat and project with no limit, hosts chats, catches devices up, passes live words, and opens in a browser." Holds keys so trusted hardware; rented server not offered. (D7 S-1, Q-5; 2.5)
- Relay stores nothing for that user except while the super-host is unreachable; user can switch that fallback off (D12 Q-13).
- Self-hosting = a super-host; no self-run relay (D8 Q-4). Today's remote access replaced in the apps; the open-in-a-browser view stays through Tailscale and is how a super-host is looked at (D8 Q-3).
- Phase 8 comes before the one release (D14 Q-3).
- Away from home: "through the relay by default, or through the user's own front door" (chat 11-11 "generally fine"), with a plain comparison of Tailscale, tunnels and the router owed before Phase 8 (O1).

UNDECIDED: the entire setup screen (pairing without a screen, start-at-login, status), how its browser view is locked, and outside access (O1; see section 5).

---

## 3. Questions asked more than once, or after he had answered (do not ask again)

| Topic | Asked in | Standing answer |
|---|---|---|
| Who the design is for | D1 Q-2, D2 S-1 | Every user and any device mix; his devices are only test cases |
| Phone parity | D1 Q-1, Q-11, Q-13; D2 Q-7; D3 S-4; D14 U-4 | Full parity; gaps named in the notice until built |
| Who changes the host | D1 Q-4, Q-5, Q-15; D2 S-3; D14 U-3 | Only him: chip or Continue here when offline; never automatic |
| Drop the half reply | D1 Q-9; D2 Q-6; D3 S-3; D5 N-3; D14 U-9 | Dropped on takeover; old host discards on return |
| Accidental duplicates / forks | D1 Q-6, Q-7; D2 Q-12; D3 S-7; D4 Q-8; D5 N-10; D9 S-5; D15 C-3, C-10 to C-12, C-16; D16 C-1 | Prevented; unavoidable ones: warn + archive older; deliberate forks equal; "Continue from here as a new version" is deliberate; section 2.7 "Versions" |
| One device controls a chat | D16 C-1 (he said this was already the design) | Already in 2.1, 2.7; do not re-propose "one writer" |
| Phone default "Continue here" when behind | D16 C-2 | Already in the 2.7 table |
| Folder-less chat | D2 Q-8; D3 S-5; D4 Q-11; D5 S-3, N-5; D14 Q-1 | Talk-only, note at the end; offer to enable sync and fetch; folder-not-synced chat: talk-only plus offer |
| Close / quit behaviour | D4 Q-6; D5 S-1, Q-5; D9 Q-3, Q-4; D12 Q-7; D13 S-1 | Section 2.6 |
| Relay hold time | D5 Q-2 (24h), D9 S-3 (48h), D10 Q-1 | 30 days or all-have-it; 1 GB |
| Relay full warning | D7 Q-3; D15 R-3 | No warnings except on a chat he cannot resume (R-3) |
| Pictures | D14 U-15 ("confused"), D15 C-1 | Chat pictures travel; only the scratch copy stays |
| OS unlock / password option | D14 Q-2 ("confused"), D15 P-5 | Real unlock where present; else ask in app and warn others; Linux with no secret store: refuse |
| GitHub switch and one-device backup | D9 Q-5; D10 S-2; D13 Q-1, Q-2 | Off on update; one-way backup for all; no special offer |
| Joining sets / already-paired device | D13 S-3 ("what?"), chat 11-13/14 | Join the two sets; no "leave first" |
| Removing each other / removal edge cases | D15 P-10; D16 D-1, D-3 | Both removed as built; any device can remove any other (2.4); he called P-10 "confusing as fuck" and D-1 is withdrawn |
| Sleep / awake | D1 Q-10; D2 Q-9, Q-10; D6 Q-3; D9 S-7; D13 Q-7 | Section 2.6 |
| Payment | D2 Q-3; D7 Q-8; D15 R-1 | Free for now; decide later; likely pays for Cloudflare before launch |
| Helper files / extras | D2 Q-5; D6 Q-1, Q-2; D8 Q-1; D9 S-8 | Chat lines plus extras travel |
| "Recent" window | D8 (48h), D12 Q-1 | 30 days everywhere |
| Quit warning for one-device users | D12 Q-7; D13 S-1 | Never shown to a one-device user |
| Storage setting for one-device users | D12 S-6; D13 S-2 | None until a second device |
| Notifications | D4 Q-13; D5 S-6 | Existing in-app only; cross-device alerts are a card |
| Anything-else catch-all questions | D1 Q-18, D2 Q-13, D4 Q-17, D5 Q-7, D6 Q-4, D7 Q-9, D9 Q-6 | "Don't know" / nothing; do not add more |
| Deck 16 (withdrawn) | C-1, C-2, D-1, D-3, plus D-2, D-5, D-4, F-1, W-1 unanswered | README: ask only what neither section 2 nor the README answers |

---

## 4. Pending owner decisions (as of deck 17)

### 4a. A normal user would meet these (can go to him)

| Id | Decision | State |
|---|---|---|
| D-2 (deck 16, README "stay, as built") | What happens to devices a removed device added | PENDING with him (lead's note). Options: A list them ticked for removal (recommended), B always remove, C leave. README's "stay" default is a builder note, not his answer |
| O1 | How a super-host is reached from outside the home | Owed before Phase 8. Lead's recommendation: the app's own relay, nothing for the user to set up; NOT yet confirmed by him. He earlier said "generally fine" to relay default plus own front door, and asked to understand Tailscale vs tunnels |
| P-4 / W-1 | Privacy wording | Direction given (short, honest, few caveats). D16 W-1 wording never answered. Confirm on the real screen |
| F-1 | Project settings files that can run commands: wait for his OK? | D15 "what?", D16 never answered. README says shown at UI review. Unsure whether it needs a separate question; a user would meet it as a notice |
| R-1 | Move relay to the paid Cloudflare plan | He will probably pay before launch; wants costs explained. Not a screen question |
| O2 | Payment from users | Decide later |
| D-4 | Max devices in a set (16) and its message | Never answered; only the message is user-visible |
| D-5 | A never-finished device stays pending with a Remove button | Never answered; user would meet it on the Devices screen |
| Backup-prompt at the switch | What, if anything, the one-time message asks about backup | D10 S-2 Open, D13 Q-2 rejected framing. Unclear what remains |
| D10 Q-6 | Backup frequency | Open; belongs to Phase 9 |
| O10 | Backup choices working on every device | Phase 9 |
| C-9 | What to show while devices have not agreed on who runs a chat | He was confused; README: not applied until the simplification study decided. Study v2 says chats are simplified to "one owner per chat". Status after deck 17 unclear; likely a user-visible state only in rare cases |

### 4b. Engineering corner cases: do NOT send back to him

O17 scheduled key rotation; O19 sidecar files following a chat; O22 / P-10 / D-1 two devices removing each other (both removed as built); O23 delete-date comparisons; O24 `send-text` leading `!`/slash commands; O25 padding live frames; O26 unproven platforms (a test matter, S-2 decided: release only when each system tested somewhere real); O14, O20, O21 resolved; C-11, C-13, C-15, C-16, C-17 (his own words: overengineering); D17 R-4 and R-5 (rejected); D-3 (already answered in 2.4); D-1 (relay referee). Stale design text to correct (not asks): section 13 still lists O4, O18, O27 and U-15 as open although D15 answered them (P-5 ask-and-warn, P-3 refuse, C-10 leave-labelled, C-1 pictures-travel); 2.3 still carries "(unconfirmed reading)".

---

## 5. Three recent decisions to record (after deck 17; lead's notes, taken as given)

1. Deck 17 R-1 "Continue in a new chat" button = YES. R-2 keep both, no question = YES. R-3 "Start this chat over on this device" button = YES (answers file shows picks new-chat, keep-both, offer).
2. R-4 (recovered-copy label) and R-5 ("Keep on all my devices" button) = REJECTED as overcomplicated (his notes in 1a). Leftovers show as an ordinary "second version" on that device. No new concept, no new label, no button. Note: R-2's proposal text in the deck said "shown there as a recovered copy of the chat"; per this decision, use the existing "Two versions" row instead, and do not use the words "recovered copy" or "not checked" anywhere.
3. Device removals: the first one wins. Outside access (O1): recommendation is the app's own relay with nothing for the user to set up (not yet confirmed by him). Pending with him: what happens to devices a removed device added (A list ticked for removal [recommended], B always remove, C leave).

---

## 6. Rules for the next deck (derived)

- Check section 2 and this file before asking anything; ask only what neither answers.
- Draw, do not describe: layout and path between screens go on 2-4 drawn designs per screen; defaults and phone width first; wording last, on real screens.
- Use app components and name 2-3 reference surfaces (Backup & sync, Games > Friends offline, Submit a ticket, Settings rows).
- No engineering corner cases, no new concepts or buttons for rare faults, plain words, no "folder"/"segments"/"marks".
