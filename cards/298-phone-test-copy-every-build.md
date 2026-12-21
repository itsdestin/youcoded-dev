---
id: 298
title: Phone test copy: every build signed with one test key, so installing a new one keeps its data
stage: planning
tags: dev-workspace, android
related: 213
branch: 298-phone-test-copy-every-build
finish: A GitHub-built and a locally built Dev copy install over each other with data kept; the script accepts a local file.
created: 2026-12-04
why: 2026-12-03 (perf session): a locally built Dev copy would not install over the phone's GitHub-built one (INSTALL_FAILED_UPDATE_INCOMPATIBLE), so the Dev copy had to be removed and lost its sign-in and computer pairing. youcoded app/build.gradle.kts already uses app/debug.keystore when it exists, but none is committed, so every GitHub run signs with a fresh key and this computer with ~/.android/debug.keystore; scripts/android-install-test-copy.sh can only re-sign toward this computer's key and takes GitHub builds only. Fix: commit a debug-only test key (Android's public 'android' password; the Dev app id is separate from the real app), and let the script install a local file (--apk). Costs one last remove-and-reinstall of the phone's Dev copy.
---
Progress
Done: nothing yet.
Next: plan it.
Blocked: nothing.

Chats
