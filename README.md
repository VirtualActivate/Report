# Daily report hub — Railway deployment guide

This is a working Next.js + PostgreSQL app: real database, real URL, works from any
device (your laptop, the timekeeper's phone) and stays in sync because everyone
is reading/writing the same database.

No login is set up — anyone with the URL can use it. Keep the link private.

## What you're setting up

1. A Railway project with PostgreSQL database (auto-provisioned)
2. This code deployed to Railway (gives you the URL)
3. An Anthropic API key (only needed for the "Upload PDF / drawing" feature on
   Masters > Space master — everything else works without it)

Takes about 10 minutes the first time.

## Step 1 — Create Railway account and project

1. Go to https://railway.app and sign up (free trial available, then pay-as-you-go).
2. Click "New Project" → "Deploy from GitHub repo".
3. If you haven't pushed this code to GitHub yet:
   - Go to https://github.com/new, create a new repository (can be private).
   - In this project folder, run:
     ```
     git init
     git add .
     git commit -m "Initial commit"
     git branch -M main
     git remote add origin <your-new-repo-url>
     git push -u origin main
     ```
4. Back in Railway, select your GitHub repository and click "Deploy".

## Step 2 — Add PostgreSQL database to Railway

1. In your Railway project, click "New Service" → "Database" → "Add PostgreSQL".
2. Railway will automatically create a PostgreSQL database and provide a `DATABASE_URL`.
3. Click on the PostgreSQL service, go to the "Variables" tab, and copy the `DATABASE_URL`.

## Step 3 — Initialize the database

1. In Railway, click on your web service (the Next.js app).
2. Go to the "Variables" tab and add:
   - `DATABASE_URL` → paste the PostgreSQL DATABASE_URL from Step 2
   - `ANTHROPIC_API_KEY` → (optional) paste your Anthropic key from https://console.anthropic.com
3. Click "Redeploy" to apply the environment variables.
4. Once deployed, click on your web service → "Console" tab → "New Console".
5. Run the database initialization script:
   ```
   node init-db.js
   ```
6. This will create all tables and insert 4 sample projects.

## Step 4 — Get your app URL

1. Railway will provide a URL like `https://your-app-name.up.railway.app`.
2. That's the link you share with your team.
3. You can also add a custom domain in Railway settings if preferred.

## Using it day to day

- Open the URL on any device — phone, laptop, tablet. No app install needed.
- First time: go to **Masters > Space master** to set up each project's
  building breakdown. Four ways to do this:
  - **Upload PDF / drawing** — upload a layout drawing or unit schedule PDF.
    Claude reads it and proposes Site Area / Level / Zone / Space ID rows,
    which you then review, fix, and confirm before anything is saved. Nothing
    is written to the database until you click Confirm.
  - **Import Excel** — upload an .xlsx with the same 4 columns (header names
    are flexible — "Unit No" / "Apartment" are also recognized for Space ID).
    Goes through the same review-and-confirm screen.
  - **Download Excel template** — a blank starter file with the right
    headers and a few example rows, if you'd rather fill it in offline first.
  - **Export current list to Excel** — downloads whatever is currently saved
    for that project, useful for sharing with site staff or backing up.
  - Or just type rows one at a time in the form at the bottom, like before.
  Also add your foremen here.
- The timekeeper uses **Daily entry** every day.
- You check **Dashboard** for progress, including a floor-plan-style visual
  per trade.
- You check **Productivity** to compare HHM in-house vs each subcontractor,
  normalized by man-days, with rule-based findings highlighting who's ahead.
- The **Procurement hub** is where materials planning lives:
  - **Material rates** — a general baseline (quantity per apartment type),
    filled in manually or via Excel import. Works from day one even before
    detailed takeoff is done.
  - **Material takeoff** — the real, per-space estimated quantity, entered
    by the estimation team at the start of each project. Download a template
    pre-filled with every space from that project's Space Master, split
    into separate tabs per discipline (Electrical / Plumbing / Mechanical /
    Fire / Other) so each estimator only works on their own tab. Where a
    space has a takeoff entry, it overrides the general rate for that space.
  - **Site stock** — a log of stock received/issued per material. Current
    stock is the running total; the Forecast nets this off against demand
    so it tells you the real shortfall, and flags materials already fully
    covered by what's on site.
  - **Forecast** — combines all of the above: remaining demand, current
    stock, real shortfall, consumption pace (from Daily Entry completions),
    and a projected need-by date. If a trade's manpower has surged (today
    vs. its 30-day average, by more than 25%), the need-by date is pulled
    forward and flagged clearly — this same alert also appears as a summary
    on the main Dashboard so PMs and the director see it without having to
    open Procurement separately.
- The **Dashboard** shows a red banner if any project has no daily entry
  logged yet today, once it's past 10:00 (Asia/Dubai time). It lists which
  projects are late and who their PM/Director contact is (set these in
  Masters > Projects). This is currently a portal-only alert — see
  "Email alerts" below for how to turn on actual emails later.
- You check **Overlaps** periodically to catch any apartment + trade that
  has been logged by more than one company, at any point in time, even
  months apart. This deliberately also surfaces normal handovers (Crew A did
  First Fix, Crew B legitimately did Second Fix later) alongside genuine
  duplicate or conflicting assignments — it's a "worth a look" list, not an
  accusation. Review each row before acting on it.

Everyone sees the same live data because it's all stored in Railway's PostgreSQL database, not on any one device.

## If you want to make a change to the app later

Edit the code, commit, and push to GitHub (`git add . && git commit -m "..."
&& git push`). Railway automatically redeploys within a minute or two — no
manual redeploy step needed.

## Local development (optional, only if you want to test changes on your
   computer before pushing)

```
npm install
cp .env.example .env.local
# edit .env.local and fill in your DATABASE_URL (can use Railway tunnel or local PostgreSQL)
npm run dev
```
Then open http://localhost:3000

## A note on `npm audit`

Running `npm audit` will show one moderate-severity warning about a `postcss`
version bundled inside Next.js itself (a build-time-only XSS advisory in
PostCSS's CSS output, not exploitable at runtime). This is a known, currently
unfixed issue inside Next.js's own dependency tree — not something this
project can resolve from its own `package.json`.

**Do not run `npm audit fix --force`** — it will downgrade Next.js to an old
2020-era release (9.3.3) and break the app. Leave this one warning as-is;
it will resolve itself the next time Next.js ships a patch that updates its
internal postcss dependency.

## Limits on the PDF upload feature

Railway's free trial has request timeout limits. In practice:
- PDFs over roughly 4MB may timeout during processing
- Very large or many-page PDFs may hit the processing window
  If that happens, split the drawing into smaller PDFs (e.g. one per floor)
  and upload each separately — the review screen lets you build up the full
  list across multiple uploads before confirming.
- Railway's paid tiers have higher limits if needed.

## Data quality, attribution, and editing

A few things were added to help keep the numbers trustworthy and let
mistakes get fixed without deleting and re-typing entries:

- **"Your name" prompt** — the first time anyone uses Daily Entry, Material
  Takeoff, or Site Stock on a given browser/device, it asks for a name and
  remembers it (stored locally on that device, not a real login). Every
  entry, takeoff row, and stock movement gets stamped with who said they
  entered it. This is self-reported, not verified — there's still no
  login — but it gives you a visible trail to ask "hey, did you mean to
  log 0 manpower here?" rather than no trail at all.
- **Inline editing on Daily Entry** — click "Edit" on any of today's logged
  rows to change Stage, Manpower, or Completed status without deleting and
  re-adding it. Edits stamp `updated_by` and `updated_at`, shown under the
  entry as "edited by ...".
- **Data quality panel on the Dashboard** — appears automatically when
  there's something worth checking: a trade that hasn't had a Daily Entry
  in 7+ days (stale productivity/material pace data), spaces in Space
  Master with no Unit Type set (silently excluded from the Materials
  forecast), entries logged with 0 manpower in the last 14 days (usually a
  typo, distorts productivity rates), or a project with no foremen or no
  subcontractors configured at all. None of these block you from using the
  app — they're flagged so a number that looks off has an explanation
  before you act on it.

## Turning on email alerts (when you're ready)

Right now, the missing-report check only shows as a banner inside the
Dashboard — nobody gets emailed yet. The check itself (`findMissingReports`
in `lib/constants.js`) is already built and already used by both the
Dashboard and a ready-to-go API route at `app/api/check-missing-reports`,
so turning on email is a small, contained addition rather than a rebuild:

1. **Set PM and Director emails per project.** Go to Masters > Projects,
   click "Edit contacts" on each project, and fill in the PM email and
   Director email. These are already saved even though no email is sent
   yet — the Dashboard banner shows them so you can confirm they're right.

2. **Sign up for Resend** (resend.com, free tier covers this easily) and
   verify a sending domain or use their default onboarding domain for
   testing. Get an API key from their dashboard.

3. **Add the Resend package and API key:**
   ```
   npm install resend
   ```
   Add `RESEND_API_KEY` to Railway's Environment Variables.

4. **Fill in the TODO in `app/api/check-missing-reports/route.js`** — there's
   a clearly marked spot where, for each missing project, you call Resend's
   `send()` with the PM and Director emails as recipients. The route already
   has the list of missing projects with their emails ready to use.

5. **Set up a cron job** using Railway's cron jobs or an external service like
   cron-job.org to call `/api/check-missing-reports` daily at 10:05 Asia/Dubai.

6. **Optional but recommended: set a `CRON_SECRET`** environment variable in
   Railway. The route already checks for this — if set, only requests with
   the matching `Authorization: Bearer <secret>` header are allowed, so
   nobody else can trigger the check by guessing the URL.

## Notes on the no-login setup

Since there's no login screen, treat the Railway URL like a shared document
link — anyone who has it can view and edit all data across all 4 projects.
If you ever want to add a simple password gate or real per-user logins,
that's a contained addition and doesn't require rebuilding anything else in this app.
