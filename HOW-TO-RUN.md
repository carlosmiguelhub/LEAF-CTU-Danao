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
allow that over `https://`, so it needs the deployed site.

### The production version

This is how the live site runs. Offline mode only works here.

```
pnpm build
pnpm start
```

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

These keep your imports and admin accounts, so you don't upload the files or set up 2FA again.

| What | Command |
|---|---|
| Delete every period and every form, submitted ones too. Start again from **Periods → Create period** | `pnpm practice:reset-forms` |
| Make every student "not activated" again, to practise **Activate** | `pnpm practice:reset-students` |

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
