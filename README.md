# Moreigga Cave — Survey Operations Hub

A deployed operations console for survey work: opportunity queue, completion ledger, reward
approval, and payout tracking. It is a real hosted web app (not a localhost file), built with
Next.js, Postgres, and a space-station interface.

Every figure in the console comes from an event that was actually recorded. There are no seeded
earnings, no projected balances, and no simulated approvals.

---

## What it does

| Area | Behaviour |
| --- | --- |
| **Opportunity queue** | Capture listings from any platform page, score them by recorded $/hour, track status (queued → claimed → in progress → completed / screened out / expired). |
| **Earnings ledger** | Confirmed, pending, available, and paid kept strictly separate. Approve, reject, or settle individual rewards. |
| **Payout bay** | Automatically batches approved rewards per platform once they cross that platform's cashout minimum, then tracks request → received with reference numbers. |
| **Platform registry** | 30 US-eligible providers across survey, panel, testing, microtask, and diary categories, with payout method, threshold, and verification state. |
| **Field kit** | Two bookmarklets: one captures a listing into the queue, one prefills your saved profile into the survey form in front of you. |
| **Scheduled sweep** | Every 15 minutes: expires stale listings, re-scores the queue, pulls an optional JSON feed, promotes balances that reached threshold, and flags overdue cashouts. |
| **Telemetry** | Throughput, effective hourly rate, screen-out rate, funnel, and per-platform performance — all derived from the ledger. |

### Deliberate design decision

The bot does **not** answer surveys or impersonate a respondent. Survey panels pay for a real
person's genuine responses, and most prohibit automation; a bot that fills them while evading
anti-bot checks is fraud against the provider. Moreigga Cave automates the *operations* around the
work — discovery, scoring, logging, approval tracking, payout batching — and keeps a human (you)
answering the questions, with the prefill bookmarklet removing most of the typing.

---

## Stack

- Next.js 15 (App Router, server actions)
- Postgres (Neon, Supabase, Vercel Postgres, or any managed instance)
- Prisma ORM
- Hand-built CSS design system (no UI framework), canvas starfield, glass panels
- Single-operator auth: signed HttpOnly cookie + `ADMIN_PASSWORD`

---

## 1. Local run (optional, for development)

```bash
npm install
cp .env.example .env       # fill in DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET
npx prisma db push
npm run db:seed
npm run dev
```

Open http://localhost:3000 and sign in with `ADMIN_PASSWORD`.

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 2. Deploy (the real target)

The app must not live on localhost. Recommended: **Vercel + Neon Postgres**, both free tiers.

### 2.1 Database

1. Create a project at [neon.tech](https://neon.tech).
2. Copy the **pooled** connection string (`...-pooler...`, `sslmode=require`).

### 2.2 Deploy the app

```bash
npx vercel            # or push the repo to GitHub and import it at vercel.com/new
```

Set these environment variables in the Vercel project (Settings → Environment Variables):

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon pooled connection string |
| `ADMIN_PASSWORD` | a long operator password |
| `SESSION_SECRET` | 32+ random characters |
| `CRON_SECRET` | another random string |
| `OPPORTUNITY_FEED_URL` | optional JSON feed (see below) |

Then run the schema push and seed **once** against the hosted database:

```bash
DATABASE_URL="postgresql://..." npx prisma db push
DATABASE_URL="postgresql://..." npm run db:seed
```

(On Windows PowerShell: `$env:DATABASE_URL="..."; npx prisma db push`.)

### 2.3 Schedule

`vercel.json` registers a daily sweep, because Vercel's free plan only permits one cron run per
day:

```json
{ "crons": [{ "path": "/api/cron/tick", "schedule": "0 9 * * *" }] }
```

For a 15-minute cadence, use either **Vercel Pro** (change the schedule to `*/15 * * * *`) or the
included GitHub Actions workflow (`.github/workflows/sweep.yml`), which needs two repository
secrets: `CAVE_URL` (e.g. `https://moreigga.vercel.app`) and `CRON_SECRET`.

Any scheduler works — cron-job.org, EasyCron, a server crontab. All of them just need:

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://your-app.vercel.app/api/cron/tick
```

You can also trigger it manually from the Command Center (“Run sweep”).

---

## 3. Daily operation

1. Open a platform from **Platforms**.
2. Click the **Capture to Cave** bookmarklet on a study you want — it lands in the queue, scored.
3. Start it, click **Prefill from Cave**, finish and submit the survey.
4. Mark it **Complete** in the queue → reward enters the ledger as *pending*.
5. When the platform approves it, hit **Approve** → it becomes *available* and is batched
   automatically the moment the platform's cashout minimum is met.
6. In **Payout Bay**, claim on the platform (official cashout flow), then record **Requested**, and
   **Received** when the money lands.

### If a payout does not appear

Payout Bay now has a **payout pipeline** strip (listings → completed → approved → batched → settled)
and a **health check**. The usual causes, in order:

| Symptom | Cause | Fix |
| --- | --- | --- |
| Pipeline shows 0 completed | No survey recorded as done | Complete a study and mark it done in the queue |
| Approved rewards but no batch | Below the platform's cashout minimum | **Batch now** forces a batch below the minimum |
| Batch exists but amount looks wrong | A reward was rejected after batching | **Reconcile** recomputes every open batch |
| Cashout stuck in *requested* | Platform has not paid yet | Health check flags anything older than 14 days |
| Nothing at all | Sweep never ran | **Reconcile** or **Run sweep** |

**Reconcile** is safe to press at any time: it repairs batch totals, deletes empty batches, and
forms new ones from eligible rewards.

## 4. Optional opportunity feed

Point `OPPORTUNITY_FEED_URL` at any JSON endpoint that returns:

```json
[
  { "platform": "prolific", "title": "Consumer habits study", "reward": 3.5, "minutes": 12, "url": "https://..." }
]
```

`platform` is the slug from the registry. Duplicates already open in the queue are skipped.

## 5. Adding a provider

Append an entry to `PLATFORMS` in `prisma/seed.ts`, then re-run `npm run db:seed`. New providers
inherit scoring, ledger, and payout tracking immediately.

## 6. Accuracy rules enforced in code

- `Completion.rewardStatus` only leaves `pending` through an explicit approve/settle action.
- A payout batch is created only when the summed approved rewards meet `Platform.minPayoutCents`
  (or when the operator explicitly forces one).
- Batch amounts are always recomputed from attached rewards, so rejecting a reward cannot leave a
  batch overstated.
- Marking a payout received — or marking a single reward paid — stamps every attached reward as
  `paid` and writes the payout record, so the payout bay and the ledger always agree.
- Batching runs in a serializable transaction and re-checks for an open batch, so concurrent sweeps
  cannot create duplicate batches.
- The dashboard reads aggregates from the database; nothing is computed from projections.

---

## File map

```
prisma/schema.prisma      data model
prisma/seed.ts            30-provider catalog + respondent profile
src/lib/tick.ts           scheduled sweep engine
src/lib/stats.ts          all dashboard aggregates
src/lib/auth.ts           signed session + capture token
src/lib/bookmarklets.ts   capture and prefill scripts
src/app/(hub)/            console pages
src/app/actions.ts        server actions (all mutations)
src/app/api/cron/tick     the scheduler endpoint
src/app/api/profile/public  profile endpoint for the prefill bookmarklet
```
