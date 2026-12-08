# How to run LEAF

Run every command in a terminal opened in this folder. In VS Code, use **Terminal → New Terminal**.
Stop a running command with **Ctrl + C**.

## First time on a computer

1. Install [Node.js](https://nodejs.org) 22 or later. Then install pnpm: `npm install -g pnpm`
2. Install the project's packages:
   ```
   pnpm install
   ```
3. Make `.env.local`. Copy `.env.example` to `.env.local` and fill it in:
   - The Supabase URL and keys come from your project, under **Project Settings → API Keys** and **Data API**.
   - The secret lines each need a random value. Make one with:
     ```
     node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
     ```

   Never commit `.env.local` or share the secret key. Keep `BIRTHDATE_PEPPER` the same once students are
   imported: if it changes, no student's birthdate will match. Keep `RECEIPT_SECRET` the same too: if it
   changes, receipts students already have stop matching at the SAO's check.

## Run the site

```
pnpm dev
```

Wait for `Ready`, then open:

| Address | What it is |
|---|---|
| http://localhost:3000 | Student app |
| http://localhost:3000/admin/login | SAO admin portal |
| http://localhost:3000/dev/kit | UI pieces, both themes (only while `pnpm dev` runs) |
| http://localhost:3000/dev/rating | Rating form preview (only while `pnpm dev` runs) |
| http://localhost:3000/dev/report | Sample PDF reports (only while `pnpm dev` runs) |

### On your phone (same Wi-Fi)

1. Find this computer's Wi-Fi address: run `ipconfig` and look under **Wireless LAN adapter Wi-Fi** →
   **IPv4 Address**, e.g. `192.168.1.90`.
2. Put it in `.env.local` as `DEV_ORIGINS=192.168.1.90` (comma-separate several), then restart `pnpm dev`.
   Without it the page loads on the phone but no button works.
3. On the phone, open `http://192.168.1.90:3000`.

If the phone can't connect:
- Set the Wi-Fi network to **Private** in Windows (**Settings → Network & internet → Wi-Fi →** your
  network), or allow Node.js through Windows Firewall when it asks.
- Turn off any VPN on the computer.

Over plain `http://` the phone can use the app but can't **install** it or use it **offline**. Phones only
allow that over `https://`, so it needs the deployed site (see "Deploy to Vercel" below).

### The production version

This is how the live site runs. Offline mode only works here.

```
pnpm build
pnpm start
```

## Deploy to Vercel (staging)

A real `https://` address, so phones can install LEAF and use it offline, and the nightly job closes
periods. This uses the same **test** Supabase project and made-up data.

1. Sign in at vercel.com with GitHub. **Add New → Project**, pick this repository, and keep the detected
   settings (Next.js, pnpm).
2. Before the first deploy, open **Environment Variables** and add every line of your `.env.local` except
   `DEV_ORIGINS`:
   - Use the **same values** for `BIRTHDATE_PEPPER` and `RECEIPT_SECRET`. A different pepper means no
     imported birthdate matches. A different receipt secret means existing receipts stop matching.
   - Turnstile's test keys are fine for staging; real keys come with production.
   - Include the three `VAPID` lines (phone reminders), and keep them. New keys make every phone turn
     reminders on again. Set `VAPID_SUBJECT` to a real contact, e.g. `mailto:` the SAO's address.
3. **Deploy.** The functions run in Singapore (`sin1` in `vercel.json`), next to the Supabase project.
4. The nightly close job (`vercel.json` → `crons`, 00:05 Manila time) works by itself: Vercel sends
   `CRON_SECRET` with each call.
5. Check the deployed site:
   - On a phone: sign in, then **Add to Home Screen** or **Install**.
   - On a computer: `/admin/login` with your authenticator code.

**Phone reminders:** they only work on the deployed site, not on `pnpm dev`.
1. On a phone, open LEAF, tap the bell, then **Turn on reminders**. On iPhone, add LEAF to the Home Screen
   first.
2. On Progress, the SAO's **Send a reminder** sends one to every student with forms left (at most every 6
   hours).

The scheduled ones go out at 8:00 AM: when an evaluation opens, 2 days before it closes and on the closing
day.

Every `git push` to `main` deploys again. Each pull request gets its own preview address.

Vercel's free Hobby plan is for personal, non-commercial use. It's fine for a demo. The real site for CTU
needs more than this staging copy:
- a Pro plan or the school's own Vercel account;
- a separate Supabase project with real backups;
- a CTU subdomain;
- real Turnstile keys and new secrets;
- two SAO accounts;
- the real imports.

## Admin accounts

**Create an admin.** The command prints a temporary password once, so copy it:

```
pnpm admin:create --email someone@example.com --name "Full Name"
```

At the first sign-in at `/admin/login`, the admin scans a QR code with an authenticator app, then chooses
their own password (12+ characters).

Add the other admins from **Settings** in the admin portal. Then a lost phone doesn't lock everyone out.

**Reset an admin who can't sign in** (lost phone, forgotten password):

```
pnpm admin:reset --email someone@example.com
```

This gives the account a new temporary password and removes its authenticator. At the next sign-in they set
up both again. If another admin can still sign in, they can do the same from **Settings** instead.

## Database (Supabase)

This folder is linked to the Supabase project. These commands act on that hosted project.

| What | Command |
|---|---|
| Apply new migrations | `pnpm supabase db push --remote` |
| Preview without changing anything | `pnpm supabase db push --remote --dry-run` |
| Regenerate the TypeScript types after a migration | `pnpm db:types` |

### Practise the demo again (test project only)

The first two keep your imports and admin accounts, so you don't upload the files or set up 2FA again.
The third deletes the imports too, to practise uploading from scratch; it still keeps admin accounts and 2FA.

| What | Command |
|---|---|
| Delete every period and every form, submitted ones too. Start again from **Periods → Create period** | `pnpm practice:reset-forms` |
| Make every student "not activated" again, to practise **Activate** | `pnpm practice:reset-students` |
| Delete every imported record (students, instructors, subjects, sections, classes, irregular class lists, import history) and every period and form. Keeps colleges, programs, semesters, SAO accounts and 2FA, settings, problem reports and the audit log. Start again from **Imports**, in order: instructors and subjects, classes, students, then irregular class lists if any | `pnpm practice:reset-imports` |

Each one asks you to confirm before it changes anything. They refuse to run on a database with more than
200 students, so they can't wipe a real student list. In real use a submitted form can never be deleted,
so there is no button for this in the app.

### Reset the database: wipe everything and start over

> **Danger.** This deletes every student, instructor, class, period, rating and audit entry.
> Only use it on the test project, never on the real one.

```
pnpm supabase db reset --remote
```

It rebuilds the tables from `supabase/migrations/` and loads `supabase/seed.sql` (sample colleges, programs
and the current semester). Add `--no-seed` to skip the sample data.

Sign-in accounts are kept by Supabase Auth, outside these tables. After a reset, if `pnpm admin:create` says
the email is already in use, delete that user in the Supabase dashboard (**Authentication → Users**) and run
it again.

## Checks

| What | Command |
|---|---|
| Type check | `pnpm typecheck` |
| Lint | `pnpm lint` |
| Unit and database tests | `pnpm test` |
| Browser tests | `pnpm test:e2e` |
| Browser tests on the production build | `E2E_PROD=1 pnpm test:e2e` (in Git Bash) |

The browser tests that need a database use the project in `.env.local`. They add made-up students,
an instructor and far-future periods to it. GitHub Actions runs everything on each push, against its own
temporary database.

## Save and publish your work

```
git add -A
git commit -m "What you changed"
git push
```
