import { prisma } from "./db";
import { perHour } from "./format";
import { reconcilePayouts } from "./payouts";

export type FeedItem = {
  platform: string;
  title: string;
  reward: number;
  minutes?: number;
  url?: string;
  category?: string;
};

async function discoverFromFeed(): Promise<number> {
  const feed = process.env.OPPORTUNITY_FEED_URL;
  if (!feed) return 0;

  let items: FeedItem[] = [];
  try {
    const res = await fetch(feed, { cache: "no-store" });
    if (!res.ok) return 0;
    const json = await res.json();
    items = Array.isArray(json) ? json : Array.isArray(json?.items) ? json.items : [];
  } catch {
    return 0;
  }

  const platforms = await prisma.platform.findMany();
  const bySlug = new Map(platforms.map((p) => [p.slug, p]));
  let added = 0;

  for (const item of items.slice(0, 200)) {
    const platform = bySlug.get(String(item.platform));
    if (!platform || !item.title) continue;
    const url = item.url ? String(item.url) : null;
    const existing = await prisma.opportunity.findFirst({
      where: {
        platformId: platform.id,
        title: String(item.title),
        url,
        status: { in: ["queued", "claimed", "in_progress"] },
      },
      select: { id: true },
    });
    if (existing) continue;

    const rewardCents = Math.max(0, Math.round(Number(item.reward ?? 0) * 100));
    const minutes = item.minutes ? Math.round(Number(item.minutes)) : null;
    await prisma.opportunity.create({
      data: {
        platformId: platform.id,
        title: String(item.title),
        rewardCents,
        estMinutes: minutes,
        url,
        category: item.category ? String(item.category) : null,
        source: "feed",
        priority: perHour(rewardCents, minutes) ?? 0,
      },
    });
    added += 1;
  }
  return added;
}

/**
 * The engine sweep. Runs on a schedule (Vercel Cron) or on demand.
 * It never fabricates activity: it only closes stale listings, re-scores the queue,
 * attaches approved rewards to payout batches, and flags payouts that need chasing.
 */
export async function runTick(trigger: string) {
  const now = new Date();
  const notes: string[] = [];

  const expired = await prisma.opportunity.updateMany({
    where: {
      status: { in: ["queued", "claimed"] },
      expiresAt: { lt: now },
    },
    data: { status: "expired" },
  });
  if (expired.count) notes.push(`${expired.count} listing(s) expired`);

  const queued = await prisma.opportunity.findMany({
    where: { status: "queued" },
    select: { id: true, rewardCents: true, estMinutes: true, priority: true },
  });
  for (const o of queued) {
    const p = perHour(o.rewardCents, o.estMinutes) ?? 0;
    if (p !== o.priority) {
      await prisma.opportunity.update({ where: { id: o.id }, data: { priority: p } });
    }
  }

  const discovered = await discoverFromFeed();
  if (discovered) notes.push(`${discovered} new listing(s) ingested`);

  // Build payout batches from approved rewards that aren't attached to a batch yet.
  const payoutResult = await reconcilePayouts({ source: trigger });
  for (const note of payoutResult.notes) notes.push(note);

  // Flag cashouts that have been sitting in "requested" for more than 14 days.
  const stale = await prisma.payout.findMany({
    where: {
      status: "requested",
      requestedAt: { lt: new Date(now.getTime() - 14 * 86400000) },
    },
    include: { platform: true },
  });
  for (const p of stale) {
    const already = await prisma.event.findFirst({
      where: {
        kind: "payout",
        message: { contains: `overdue on ${p.platform.name}` },
        createdAt: { gte: new Date(now.getTime() - 86400000) },
      },
    });
    if (already) continue;
    await prisma.event.create({
      data: {
        kind: "payout",
        message: `Cashout overdue on ${p.platform.name} — $${(p.amountCents / 100).toFixed(2)} requested ${Math.floor(
          (now.getTime() - new Date(p.requestedAt!).getTime()) / 86400000
        )} days ago`,
      },
    });
    notes.push(`${p.platform.name} cashout overdue`);
  }

  const summary = notes.length ? notes.join(" · ") : "Queue clean, thresholds unchanged";
  await prisma.event.create({
    data: { kind: "sweep", message: `Sweep (${trigger}) — ${summary}` },
  });

  return { ok: true, at: now.toISOString(), notes };
}
