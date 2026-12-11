import { prisma } from "./db";
import { startOfDay, startOfMonth, startOfWeek } from "./format";

export type PlatformRollup = {
  platformId: string;
  name: string;
  slug: string;
  minPayoutCents: number | null;
  payoutMethod: string | null;
  pendingCents: number;
  availableCents: number;
  paidCents: number;
  confirmedCents: number;
  completions: number;
  lastCompletion: Date | null;
};

export type Series = { label: string; cents: number; count: number };

export async function getOverview() {
  const now = new Date();
  const day = startOfDay(now);
  const week = startOfWeek(now);
  const month = startOfMonth(now);
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  const [completions, payouts, opportunities, platforms, events] = await Promise.all([
    prisma.completion.findMany({
      orderBy: { completedAt: "desc" },
      include: { platform: { select: { name: true, slug: true } }, payout: true },
    }),
    prisma.payout.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.opportunity.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: { platform: { select: { name: true, slug: true } }, completion: true },
    }),
    prisma.platform.findMany({ orderBy: { name: "asc" } }),
    prisma.event.findMany({ orderBy: { createdAt: "desc" }, take: 18 }),
  ]);

  const earned = completions.filter((c) => c.status !== "rejected");
  const pending = completions.filter((c) => c.rewardStatus === "pending" && c.status !== "rejected");
  const available = completions.filter((c) => c.rewardStatus === "available");
  const paid = completions.filter((c) => c.rewardStatus === "paid");

  const sum = (rows: { rewardCents: number }[]) => rows.reduce((a, b) => a + b.rewardCents, 0);
  const sumSince = (since: Date) =>
    sum(earned.filter((c) => new Date(c.completedAt) >= since));

  const lastHour = earned.filter((c) => new Date(c.completedAt) >= hourAgo).length;

  const minutesTotal = earned.reduce((a, c) => a + (c.minutesSpent ?? 0), 0);

  const rollups = new Map<string, PlatformRollup>();
  for (const p of platforms) {
    rollups.set(p.id, {
      platformId: p.id,
      name: p.name,
      slug: p.slug,
      minPayoutCents: p.minPayoutCents,
      payoutMethod: p.payoutMethod,
      pendingCents: 0,
      availableCents: 0,
      paidCents: 0,
      confirmedCents: 0,
      completions: 0,
      lastCompletion: null,
    });
  }
  for (const c of completions) {
    const r = rollups.get(c.platformId);
    if (!r) continue;
    if (c.status === "rejected") continue;
    r.completions += 1;
    if (c.rewardStatus === "pending") r.pendingCents += c.rewardCents;
    if (c.rewardStatus === "available") r.availableCents += c.rewardCents;
    if (c.rewardStatus === "paid") r.paidCents += c.rewardCents;
    r.confirmedCents += c.rewardCents;
    if (!r.lastCompletion || new Date(c.completedAt) > r.lastCompletion) {
      r.lastCompletion = new Date(c.completedAt);
    }
  }

  // 8-week rolling series of recorded earnings.
  const series: Series[] = [];
  for (let i = 7; i >= 0; i--) {
    const end = new Date(day);
    end.setDate(end.getDate() - i * 7 + 7);
    const start = new Date(end);
    start.setDate(start.getDate() - 7);
    const rows = earned.filter((c) => {
      const d = new Date(c.completedAt);
      return d >= start && d < end;
    });
    series.push({
      label: `${start.getMonth() + 1}/${start.getDate()}`,
      cents: sum(rows),
      count: rows.length,
    });
  }

  const statusCounts = {
    queued: opportunities.filter((o) => o.status === "queued").length,
    claimed: opportunities.filter((o) => o.status === "claimed").length,
    in_progress: opportunities.filter((o) => o.status === "in_progress").length,
    completed: opportunities.filter((o) => o.status === "completed").length,
    screened_out: opportunities.filter((o) => o.status === "screened_out").length,
    expired: opportunities.filter((o) => o.status === "expired").length,
  };

  return {
    totals: {
      confirmedCents: sum(earned),
      pendingCents: sum(pending),
      availableCents: sum(available),
      paidCents: sum(paid),
      todayCents: sumSince(day),
      weekCents: sumSince(week),
      monthCents: sumSince(month),
      completions: earned.length,
      pendingCount: pending.length,
      availableCount: available.length,
      paidCount: paid.length,
      lastHour,
      minutesTotal,
      avgPerSurvey: earned.length ? Math.round(sum(earned) / earned.length) : 0,
      effectivePerHour: minutesTotal > 0 ? Math.round((sum(earned) / minutesTotal) * 60) : 0,
    },
    series,
    rollups: Array.from(rollups.values()).sort((a, b) => b.confirmedCents - a.confirmedCents),
    opportunities,
    payouts,
    events,
    platforms,
    statusCounts,
    now,
  };
}

export type Overview = Awaited<ReturnType<typeof getOverview>>;
