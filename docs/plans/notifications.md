# Plan: Notifications (in the app, and on the phone)

Status: built 2026-12-06 (docs/DECISIONS.md 74; migration 14). Real pushes still need checking on a
real Android phone and iPhone with the deployed site.

## Goal

Remind students to rate their instructors, without SMS.
- **In the app (everyone):** a bell at the top right of every student page. A dot means something new. It opens a
  list of messages. This works for every student, installed or not.
- **On the phone (those who allow it):** the same messages pop up as phone notifications, even when LEAF is
  closed. This uses web push, built into PWAs.
  - Android: works in the browser or installed.
  - iPhone: works only once LEAF is added to the Home Screen (iOS 16.4+).

  If a student never allows it, nothing breaks: they still see the bell.

No SMS, no phone numbers, no paid service. Web push is free: the phone's own push service (Google's or
Apple's) delivers the message.

## What students see

1. **The bell** (top right; `AppBarIconButton`, already in the design and the component kit):
   - on My Forms, Report a Problem, Profile and My Receipt;
   - not on task screens with a back arrow (the rating form, the privacy notice);
   - a dot when there are unread messages. In an installed app it sits in the free space at the top right.
2. **The Notifications page** (`/notifications`, opened by the bell):
   - A **"Phone reminders" card**, which shows one of five states:
     - **Off:** a **Turn on reminders** button. Tapping it shows the phone's own Allow/Block prompt (phones only
       allow that prompt after a tap).
     - **On:** "Reminders are on for this phone", and **Turn off**.
     - **Blocked:** the student tapped Block before, so explain how to allow it again in the phone's settings.
     - **iPhone, not installed:** "On iPhone, add LEAF to your Home Screen first to get reminders", with the
       steps (reuses `InstallPrompt`).
     - **Not supported** (old browser): say so; the bell list still works.
   - **The message list**, newest first: title, short text, when (Manila time). Tapping one goes where it points
     (My Forms, the receipt). Opening the page marks them read.
3. **Phone notifications:** the same title and text, with the CTU seal as the icon. Tapping one opens LEAF on
   that page, or brings an open LEAF to the front.

## Which messages, and when

Only to students who still have forms to do: no nagging those who finished. One message per kind per period.

| When | Title | Text | Opens |
| --- | --- | --- | --- |
| The SAO opens a period (or its start date arrives) | Faculty evaluation is open | Rate your 5 instructors by Dec 20. | My Forms |
| 2 days before it closes, 8:00 AM | 2 days left to rate | You have 3 forms left. It takes about 9 minutes. | My Forms |
| Closing day, 8:00 AM | Last day to rate your instructors | 2 forms left. The evaluation closes tonight at 11:59 PM. | My Forms |
| The student submits their last form (in-app only, no push) | Your receipt is ready | Show it at the SAO if they ask. | My Receipt |
| Optional: the SAO presses "Send a reminder" on Progress | Reminder from the SAO | You have 2 forms left. Closes Dec 20. | My Forms |

- **Nothing private on the lock screen:** no names, instructors, subjects or scores. Counts and dates only.
- **Daytime only:** scheduled reminders go out at 8:00 AM Manila. An "open" message for a period opened at
  night waits until morning.
- **The SAO's manual reminder** (optional) goes only to students with forms left. It is allowed at most once
  every 6 hours and is audit-logged (`notify.remind`).

## How it works

1. **Keys:** a VAPID key pair identifies LEAF to the push services. Generate it once
   (`npx web-push generate-vapid-keys`) and set:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`;
   - `VAPID_PRIVATE_KEY`;
   - `VAPID_SUBJECT` (`mailto:` the SAO's address).

   Add them to `.env.local`, `.env.example`, CI and Vercel. Without them the bell list still works, and the
   reminders card says reminders aren't set up.
2. **Database** (new migration):
   - `push_subscriptions`: student, endpoint (unique), keys, created/last-used. One row per phone or browser.
   - `student_notifications`: student, period, kind, title, text, link, created_at, read_at, pushed_at.
     - `unique (student_id, period_id, kind)`, so a job that runs twice never sends twice.
     - It is both the bell's list and the record of what was sent.
   - RLS on, no policies, service role only (CLAUDE.md hard rules).
3. **Background script** (`src/app/sw.ts`, Serwist; registered in production builds):
   - shows a push as a notification (title, text, seal icon, link);
   - on tap, focuses an open LEAF or opens the link.

   It still caches nothing new: the message arrives inside the push itself.
4. **Turning it on** (`<RemindersCard>`, client):
   1. after the tap, `Notification.requestPermission()`;
   2. then `pushManager.subscribe()` with the public key;
   3. then a server action saves the subscription for the signed-in student (`requireStudent()`, Zod).

   Turning off unsubscribes and deletes the row.
5. **Sending** (`src/modules/notifications/`):
   - **Pure functions (with tests):**
     - who is due which message, from the period dates and each student's progress;
     - the text of each message.
   - **`web-push` library:** sends to every subscription of each due student, in batches of about 100 at a
     time. A phone that answers "gone" (404/410) has its subscription deleted. Other failures are counted and
     left for the next run.
   - **When it runs:**
     - a second daily Vercel Cron, `/api/cron/reminders` at 8:00 AM Manila (Hobby allows daily jobs), protected
       by `CRON_SECRET` like close-periods;
     - opening a period from the SAO console writes the "open" messages at once (the push waits for 8:00 AM).
6. **Shared phones and sign-outs:**
   - Log out deletes this phone's subscription and unsubscribes, so the next student on a borrowed phone never
     gets the previous student's reminders.
   - The SAO's "Reset sign-in" and the practice reset remove that student's subscriptions too.

## Steps

1. Migration (2 tables), types, PGlite tests:
   - the unique ledger;
   - a cascade when a student is deleted;
   - the reset scripts clear subscriptions.
2. `src/modules/notifications/`: `due.ts` (who gets what), `messages.ts` (wording), `send.ts` (web-push,
   batching, cleanup). Unit tests cover:
   - finished students get nothing;
   - 2-days-before and closing-day;
   - no repeats;
   - no names in any text.
3. Background script: the `push` and `notificationclick` handlers.
4. Student UI:
   - the bell (with the unread dot) in the AppBar of the four pages;
   - `/notifications` with the reminders card and the list;
   - mark-read;
   - the iPhone install guide;
   - add any new icons to `ICON_NAMES`.
5. Server actions: subscribe, unsubscribe, mark read. Logout clears the subscription.
6. Cron route `/api/cron/reminders` + `vercel.json`. The "open" messages are written from the open-period action.
7. Optional: "Send a reminder" on the SAO's Progress page (6-hour limit, audit).
8. Tests:
   - e2e: the bell and its dot, the page, mark-read, and turning on with a stubbed push manager (real push
     can't run in CI);
   - by hand: a real Android phone and a real iPhone on the Vercel site.
9. Docs: CLAUDE.md, DECISIONS, PROGRESS, HOW-TO-RUN (the VAPID keys and how to test on a phone).

## Limits to know

- **iPhone:** reminders only after "Add to Home Screen". Students who don't install still get the bell list.
- **Some Android brands** (Xiaomi, Oppo, Vivo, Realme) can delay notifications to save battery. Most arrive,
  some late.
- **Permission is the student's choice.** Once they tap Block, only they can undo it, in the phone's settings.
  The card explains how.
- **Testing needs the deployed site:** push only works over `https://` and in a production build. Use the Vercel
  site and a real phone; plain `pnpm dev` can show the bell list but not real pushes.
- **The SAO's announcements still matter:** the Facebook page and class mayors reach students who never open
  LEAF.

## Size

About two sessions:
1. Database, sending, cron and the background script.
2. The bell, the Notifications page, logout clean-up and tests, then a check on real phones.

## Questions (defaults chosen)

- Reminders at 2 days before and on closing day, at 8:00 AM. More (for example "halfway") would be easy to add.
- The SAO's manual "Send a reminder": include it? Default: yes, limited to once every 6 hours.
- Message language: English for now; Cebuano with the questionnaire later.
