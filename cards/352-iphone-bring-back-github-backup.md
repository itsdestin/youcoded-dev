---
id: 352
title: iPhone: bring back GitHub backup, project sync and connecting GitHub
stage: planning
tags: ios, sync, settings/sync, github, feature
related: 89, 64
branch: 352-iphone-bring-back-github-backup
finish: On iPhone, a user can connect GitHub, turn on GitHub backup and sync a project, exactly as on Android — or Mesh sync fully replaces these and the hidden options are removed for good.
created: 2026-12-13
why: The 2026-12-12 iPhone sweep found every GitHub path is a dead end on iPhone: Backup & sync → Set up sync → GitHub, Settings → Account → Connected services → GitHub, and Add a project's 'syncs across your devices' and 'keep a second copy on top of GitHub' all ask the user to install GitHub's command-line tool (gh) from cli.github.com, which cannot be done on a phone. Destin (2026-12-12): 'we can hide github for now, but make sure its recorded adequately so we dont forget to deal with it'. So the iPhone build hides these options for now; until this card is done, iPhone has no backup except Google Drive (untested on iPhone) and no project sync. Two ways to finish: (a) make gh and a GitHub sign-in work inside the phone's Linux box (several days; the box already runs Alpine, so gh can be preinstalled, and sign-in can use GitHub's device-code login which opens the browser), or (b) let Mesh sync (#64) replace GitHub backup on iPhone and delete the hidden options. Undo the hiding by searching the app code for the iPhone GitHub-hiding check added on session/89-iphone-app.
---
Progress
Done: 2026-12-12 session/89-iphone-app (88c92327d): the whole Backup & sync row is hidden on iPhone, not just GitHub — Google Drive backup needs rclone, also a separate program iOS cannot start. Also hidden: the 'Sync off' status chip and 'syncs across your devices' in Add a project. All gated on the capability cloudSync (shared/capabilities.ts, false only in IOS_LOCAL_CAPABILITIES); flip it to bring everything back. Settings → Account → Connected services → GitHub stays: it signs in without the gh tool and Pages/publishing use it.
Next: Follow-up Destin asked for 2026-12-29 (Mesh walkthrough Q-89): the first Mesh release shows only project names on iPhone ('Project files aren't on iPhone yet'); next, a synced project's files open and update on iPhone through the Mesh. Then decide whether git + rclone + gh inside the box is still needed.
Blocked: nothing.

Chats
