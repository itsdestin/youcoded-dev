---
status: draft
date: 2026-12-13
card: 372
---

# Sending the iPhone app to Apple: your steps in App Store Connect

What only you can do (it is your Apple account). Claude prepares every piece of text and every picture first and
hands them to you; nothing here is sent until you press **Submit for Review** in step 9.

Where: appstoreconnect.apple.com → Apps → YouCoded. The app already exists there (the TestFlight builds go to it).

## Before you start (Claude does these, then tells you)
- The public copy is built and in TestFlight, and you have tried it once on your phone.
- The marketplace server change (reports reach the team) is merged, so the Report button works for the reviewer.
- The store wording and screenshots are drafted and you have approved them (wording is shown to you on the real
  screens last, as usual).

## 1. App Information (left menu)
- **Name:** YouCoded. **Subtitle** (30 letters max): from the approved wording.
- **Category:** Productivity (second: Developer Tools).
- **Content rights:** "Does not contain third-party content you don't have rights to": the marketplace items are
  published by their makers under their own licences; answer as Claude's wording sheet says.

## 2. Pricing and Availability
- **Price:** Free. **Availability:** all countries, unless you want to start smaller.

## 3. App Privacy
- **Privacy policy address:** https://itsdestin.github.io/youcoded/privacy.html (already has the iPhone section).
- **Data the app collects:** answer from Claude's sheet, which follows the policy line by line. In short: the
  iPhone app sends no usage counts; an account (only if someone signs in to the marketplace) holds a name, email and
  their reviews, likes and reports; chats go straight to the AI company the person chose, never to us.

## 4. Age Rating
- Answer the questionnaire from Claude's sheet. Expect a higher rating because the app has an open AI chat and
  user-made content (marketplace items and reviews, with Report and Hide).

## 5. The version page (iOS App → 1.0 Prepare for Submission)
- **Screenshots:** the 6.9-inch iPhone size is the one Apple requires; Claude records them from the real app.
- **Description, keywords, support address, promotional text:** paste from the approved wording.
- **Build:** pick the newest *public* build (TestFlight shows which; never one of "our copy" builds).

## 6. App Review Information (same page, near the bottom)
- **Sign-in required:** No (there is no YouCoded login to give them).
- **Notes:** paste the text from `reviewer-notes-draft.md` section 1, then paste the reviewer key from
  `~/.config/youcoded-dev/app-review-anthropic.key` where it says Key. Check first that the key's credits have not
  run out or expired.
- **Contact:** your name, phone and email.

## 7. Export compliance
- When asked about encryption: the app uses only standard encryption (HTTPS and the phone's keychain), which is
  exempt. Answer "Yes, uses encryption" then "exempt" as Claude's sheet says.

## 8. Version release
- Pick **Manually release this version**, so an approval does not go live before you are ready.

## 9. Submit for Review
- Press **Add for Review**, then **Submit**. Apple usually answers in one to three days. If they reject it, send
  Claude the message exactly as written; the fallbacks are ready (reviewer-notes-draft.md sections 4 and 6).
