---
status: draft
date: 2026-12-26
card: 31
---

# Google Play listing: the words and the form answers

A session pastes these into Play Console once the account exists. Pictures: `images/` (redraw with `source/build.sh`).
Limits checked 2026-12-26: name 30 characters, short description 80, full description 4,000.

## Store listing

**App name:** YouCoded

**Short description:** Your AI assistant that builds the apps, games and looks you ask for.

**Full description:**

YouCoded is your personal AI assistant and open source everything app. Ask for what you want, in plain words, and it builds it right inside the app.

ASK FOR AN APP, THEN USE IT
A page that runs your home. A tracker for your bills. A trip planner. Say what you need and it becomes a small app inside YouCoded that you can keep changing.

MAKE IT LOOK LIKE YOU
Change the colors, wallpaper, fonts and mascot, or describe a whole new look and have it made.

THE ASSISTANT RUNS ON YOUR PHONE
Attach files, ask questions, get writing, research and pictures made. Your conversations stay on your phone and go only to the AI you picked.

YOU STAY IN CHARGE
YouCoded asks before it acts. You decide what it may do on its own, and you can take that back at any time.

SHARE WHAT YOU MAKE
Install themes and skills other people made, or publish your own. Play chess or Connect 4 with a friend while your assistant works.

USE THE AI YOU ALREADY HAVE
Sign in with your own Claude or ChatGPT plan, use OpenRouter, or add your own API key. YouCoded adds no charge of its own.

FREE AND OPEN SOURCE
No ads and no subscription to us. Anyone can read the code and change it.

You need an account with an AI service, and an internet connection to reach it. AI can make mistakes, so check anything important. Press and hold a reply to report it.

YouCoded is an independent, community-built project. Not affiliated with, endorsed by, or officially supported by Anthropic, OpenAI, Google, or OpenRouter.

**Category:** Productivity · **Email:** support@youcoded.ai · **Website:** https://youcoded.ai · **Phone:** (480) 442-0530
**Privacy policy:** https://youcoded.ai/privacy.html · **Account deletion:** https://youcoded.ai/delete-account.html

## App content forms

- **Ads:** no. **Government app / health / financial features:** none. **Price:** free, no in-app products.
- **Target age:** 18 and over. Claude requires 18, and an adult audience keeps the app out of Google's rules for children's apps.
- **Content rating questionnaire:** people can interact (game chat, public reviews): yes. People can share their location with others: no. Digital purchases: no. Open AI chat that can answer about anything: yes. Violence, sex, drugs, gambling made by us: none.

### Data safety
Google counts anything the app sends off the phone, even when it goes to the person's own AI account.

| Data type | Collected | Shared | Required? | Why | What it is |
|---|---|---|---|---|---|
| Approximate location | yes | no | optional (switch in About) | Analytics | country and region worked out from the internet address |
| Name | yes | no | optional | App functionality, Account management | GitHub display name, only if signed in |
| User IDs | yes | no | optional | App functionality, Account management | GitHub ID, username, handle |
| Other in-app messages | yes | no (the person sends it) | required | App functionality | chats, sent to the AI service the person chose, never to us; live game chat, not stored |
| Photos and videos; Files and docs; Voice or sound recordings | yes | no (the person sends it) | optional | App functionality | what someone attaches to a chat or adds to their own sync |
| App interactions | yes | no | optional | Analytics | the once-a-day count and first-run steps |
| Other user-generated content | yes | no | optional | App functionality, Fraud prevention/security/compliance | reviews, comments, reports |
| Diagnostics | yes | no (the person sends it) | optional | App functionality | the log in a bug report, after they read it |
| Device or other IDs | yes | no | optional | Analytics, App functionality | scrambled phone code for the count; device name and ID for sync |

- **Encrypted in transit:** yes. (A connection to the person's own computer runs only inside Tailscale's encrypted tunnel.)
- **People can ask for deletion:** yes, in the app and at the web address above.

### Foreground service (special use)
- **What it does:** Runs the assistant the person is chatting with, on the phone itself. It starts when they open the app. A reply, or a task they asked for, can take many minutes; it carries on when they switch apps or the screen turns off. A notification shows the whole time and has a Stop button.
- **If interrupted:** the reply is cut off and unsaved work of that task is lost.
- **Why no other type fits:** it is not a sync, call, media or location task, and the data-sync type is limited to six hours a day.
- **Video:** Destin records it on his phone (steps.md, step 5); upload unlisted to YouTube.

### App access (for Google's reviewer)
> No YouCoded login is needed. On the first screen choose "Use an API key" and paste the Anthropic key below. It is ours, limited to a small amount of credit, and works from anywhere. It opens the app's own chat and everything else in the app. "Log in with Claude" and "Log in with ChatGPT" need the person's own paid plan and lead to the same chat screen.
>
> The assistant can run commands on files inside the app's own private folder, each shown and, by default, approved by the person first. Every program it runs ships inside this app; the app downloads no programs. Press and hold any reply to report it. Every marketplace item has a Report button.

Key: `~/.config/youcoded-dev/app-review-anthropic.key`. Paste it only into Play Console. Check that it still has credit before every submission.

## Known review risks
1. An assistant that writes and runs scripts. Google's rule excepts code run by an interpreter without direct access to Android's functions, which describes ours. Google decides.
2. The special-use background service is always reviewed by a person.
3. Community themes based on trademarked characters. Keep them out of the pictures; expect to hide one if its owner complains.
